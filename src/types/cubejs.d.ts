declare module 'cubejs' {
  class Cube {
    constructor(other?: Cube);
    static fromString(str: string): Cube;
    static random(): Cube;
    static inverse(alg: string): string;
    static initSolver(): void;
    asString(): string;
    move(alg: string): Cube;
    isSolved(): boolean;
    solve(maxDepth?: number): string;
    clone(): Cube;
  }
  export default Cube;
}
