/** The music the rain knows. D major throughout, so that whatever falls when, nothing is ever wrong. Numbers are MIDI notes: 62 is the D above middle C. */
export const STEP = .27; // one quaver, in seconds
export const SCALE = [2, 4, 6, 9, 11];
export const CHORDS: Record<string, number[]> = {
  D: [38, 45, 50, 57, 62, 64, 66, 69, 74, 78], G: [43, 50, 55, 59, 62, 66, 69, 71, 74, 78], Bm: [35, 42, 47, 54, 57, 62, 66, 69, 73, 78], Em: [40, 47, 52, 55, 59, 62, 66, 71, 74, 79],
  As: [33, 45, 52, 57, 59, 62, 64, 69, 71, 76], A: [33, 45, 52, 57, 61, 64, 69, 71, 73, 76], F: [42, 45, 50, 57, 62, 66, 69, 74, 76, 78], // F: D over F sharp
};
/** Four bars that lead to each picture. The last is always the one that wants to go home. */
export const STORMS = [['Bm', 'G', 'Em', 'As'], ['G', 'F', 'Em', 'A'], ['Em', 'F', 'G', 'As'], ['F', 'G', 'Em', 'A'], ['Bm', 'F', 'G', 'As'], ['G', 'Em', 'Bm', 'A'], ['Em', 'Bm', 'G', 'As']];
/** The last bar of a storm, quaver by quaver, walking down to the D that every arrival contains. */
export const LEAD = [81, 0, 78, 0, 76, 0, 76, 0];
/** What is sung while a picture stands. [quaver, note] */
export const HOLDS: { chords: [string, string]; tune: [number, number][] }[] = [
  { chords: ['D', 'G'], tune: [[3, 78], [5, 81], [8, 76], [11, 74], [17, 83], [19, 81], [22, 78], [26, 76], [30, 74]] },
  { chords: ['Bm', 'G'], tune: [[3, 74], [5, 78], [8, 81], [12, 76], [17, 74], [20, 71], [24, 78], [28, 76]] },
  { chords: ['D', 'G'], tune: [[3, 81], [6, 78], [8, 86], [12, 81], [17, 83], [20, 79], [23, 78], [27, 81]] },
  { chords: ['Bm', 'G'], tune: [[3, 74], [5, 78], [7, 81], [10, 78], [13, 76], [17, 74], [20, 71], [24, 74], [28, 78]] },
  { chords: ['G', 'F'], tune: [[3, 83], [5, 86], [8, 81], [12, 78], [17, 81], [20, 78], [23, 76], [27, 74]] },
  { chords: ['D', 'As'], tune: [[3, 76], [5, 78], [7, 81], [9, 83], [13, 81], [17, 76], [20, 74], [24, 71], [28, 69]] },
  { chords: ['Bm', 'D'], tune: [[3, 81], [6, 83], [9, 78], [13, 74], [17, 76], [19, 78], [22, 81], [26, 86]] },
];
/** The ride: chords, two strides each; and which chord tone each of the horse's eleven frames plays (-1: rest). */
export const RIDE = ['Bm', 'G', 'D', 'As'];
export const ARP = [0, -1, 2, 4, 3, 5, -1, 4, 2, 3, 1];
