"""The face swap server (face_swap_server.py) on Modal, for pictures. Private: every request needs a
Modal proxy token, which the dev server's proxy adds (vite.config.js, FACE_SWAP_* in .env.local).

Deploy from this folder: python -m modal deploy modal_face_swap.py

It sleeps, costing nothing, until it's asked something. Keep the workspace's monthly budget (Modal
dashboard > Settings > Usage and billing) at the free credits or below: that's the cap on the cost.
"""
import modal

RELEASES = "https://github.com/deepinsight/insightface/releases/download/model-zoo"
FACES_DIR = "/root/.insightface/models/buffalo_l"
SWAPPER = "/models/inswapper_128.onnx"


def fetch(name: str, sha256: str) -> str:
    """A command that downloads a model to /models, refusing a file that isn't the one we expect."""
    return f"curl -fsSL --retry 3 -o /models/{name} {RELEASES}/{name} && echo '{sha256}  /models/{name}' | sha256sum -c -"


image = (
    modal.Image.debian_slim(python_version="3.12")
    # The two libraries OpenCV needs, and the tools to fetch the models with.
    .apt_install("libgl1", "libglib2.0-0", "curl", "unzip")
    .uv_pip_install("insightface==2.1", "opencv-python<5", "fastapi", "uvicorn", "pydantic", "numpy", "onnxruntime")
    .run_commands(
        "mkdir -p /models",
        fetch("inswapper_128.onnx", "e4a3f08c753cb72d04e10aa0f7dbe3deebbf39567d4ead6dce08e98aa49e16af"),
        fetch("buffalo_l.zip", "80ffe37d8a5940d59a7384c201a2a38d4741f2f3c51eef46ebb28218a7b0ca2f"),
        # Only the models the swap uses (finding a face, and whose it is): the pack's other three
        # guess landmarks, age and gender, and would make every picture slower.
        f"unzip -j /models/buffalo_l.zip '*det_10g.onnx' '*w600k_r50.onnx' -d {FACES_DIR} && rm /models/buffalo_l.zip",
    )
    # FACE_SWAP_HOSTS: the server answers only to names it's given (face_swap_server.py), and here
    # that's Modal's address for it.
    .env({"INSWAPPER_MODEL_PATH": SWAPPER, "FACE_SWAP_VIDEO": "0", "FACE_SWAP_HOSTS": "*.modal.run"})
    .add_local_python_source("face_swap_server", "net_guard")
)

app = modal.App("memelime-face-swap", image=image)


@app.cls(
    cpu=(2.0, 4.0),
    memory=3072,
    # One copy at a time, asleep a minute after its last request: the most it can cost.
    max_containers=1,
    scaledown_window=60,
    timeout=120,
    # Wakes from a copy of its memory with the models already loaded.
    enable_memory_snapshot=True,
)
@modal.concurrent(max_inputs=4)
class FaceSwap:
    @modal.enter(snap=True)
    def load(self):
        import face_swap_server

        face_swap_server.get_models()

    @modal.asgi_app(label="memelime-face-swap", requires_proxy_auth=True)
    def web(self):
        import face_swap_server

        return face_swap_server.app
