// The part of d3-delaunay the face morph uses (the package ships no types).
declare module 'd3-delaunay' {
  export class Delaunay {
    static from(points: ArrayLike<readonly [number, number]>): Delaunay;
    // Each three entries are the point indices of one triangle.
    readonly triangles: Uint32Array;
  }
}
