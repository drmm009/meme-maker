// Cosmic blur-swirl showcase card: orbits local meme template thumbnails outward along a
// golden-angle vortex with blurred depth near the center and sharp edges around a centered CTA.
import './templateSwirl.css';

interface SwirlTemplate {
  id: string;
  src: string;
  angle: number;
  tilt: number;
}

const RAW_TEMPLATES = [
  { id: 'drake-no', src: './images/drake-pointing.jpg', tilt: -9 },
  { id: 'drake-yes', src: './images/drake-smile.jpg', tilt: 11 },
  { id: 'batman', src: './images/creator-batman-slap.jpg', tilt: -14 },
  { id: 'hairstyle', src: './images/desi-wifi-hairstyle.jpg', tilt: 8 },
  { id: 'akshay-cry', src: './images/Akshay-Kumar-funny-crying-1024x664.webp', tilt: -12 },
  { id: 'arjun', src: './images/arjun-kapoor-angry-1024x1018.webp', tilt: 14 },
  { id: 'aura', src: './images/aura-farming-kid.webp', tilt: -7 },
  { id: 'doakes', src: './images/James-Doakes-Staring-1024x890.webp', tilt: 10 },
  { id: 'akshay-disguise', src: './images/akshay-kumar-disguised-reaction-1024x955.jpg', tilt: -11 },
  { id: 'akshay-slap', src: './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg', tilt: 13 },
  { id: 'magnus', src: './images/Magnus-Carlsen-table-slam-1024x419.webp', tilt: -8 },
  { id: 'sunny-srk', src: './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg', tilt: 9 },
  { id: 'mirzapur', src: './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp', tilt: -13 },
  { id: 'selfie', src: './images/custom-mirror-selfie-new.jpg', tilt: 7 },
] as const;

const CYCLE_SECONDS = 22;

const SWIRL_ITEMS: SwirlTemplate[] = RAW_TEMPLATES.map((item, i) => ({
  id: item.id,
  src: item.src,
  // Golden-angle phyllotaxis prevents spokes and keeps every ring balanced around the center.
  angle: Math.round(i * 137.5 * 10) / 10,
  tilt: item.tilt,
}));

export interface TemplateSwirlCardProps {
  onExplore: () => void;
}

export default function TemplateSwirlCard({ onExplore }: TemplateSwirlCardProps) {
  return (
    <section className="ios ts-section" aria-label="Meme Templates Universe">
      <div className="ts-card ts-swirl-card">
        <div className="ts-vortex" aria-hidden="true">
          {SWIRL_ITEMS.map((item, index) => {
            const delay = -((index * CYCLE_SECONDS) / SWIRL_ITEMS.length);
            return (
              <div
                key={item.id}
                className="ts-tile"
                style={{
                  '--ts-angle': `${item.angle}deg`,
                  '--ts-tilt': `${item.tilt}deg`,
                  animationDelay: `${delay.toFixed(2)}s`,
                } as React.CSSProperties}
              >
                <img src={item.src} alt="" loading="eager" decoding="async" draggable={false} />
              </div>
            );
          })}
        </div>

        <div className="ts-eye" aria-hidden="true" />

        <div className="ts-center">
          <h2 className="ts-title">A whole meme universe</h2>
          <p className="ts-sub">Templates — Trending, Desi &amp; Classics</p>
          <button type="button" className="ts-cta" onClick={onExplore}>
            Explore
          </button>
        </div>

        <div className="ts-meta" aria-hidden="true">
          <span>Blur Swirl</span>
          <span>200+ Templates</span>
          <span>Free Studio</span>
        </div>
      </div>
    </section>
  );
}
