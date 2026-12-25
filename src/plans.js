// Street plans, shared by the buildings, the printed pages, the crowd and the army.
const inside = (x, z, [a, b, c, d], m = 0) => x > a - m && x < b + m && z > c - m && z < d + m
export const PLANS = [
  {
    noun: 'city', label: 'Torn down', time: 100, guns: [9, 11], rain: [16, 31], night: 0, seed: 20,
    cols: [[-43, -34], [-29.5, -18.5], [-14, -4.2], [4.2, 14], [18.5, 29.5], [34, 43]],
    rows: [[-25, -15.5], [-11, -1.8], [2.8, 12], [16.5, 25]],
    lanes: [-31.75, -16.25, 0, 16.25, 31.75], streets: [-13.25, .5, 14.25],
    park: [1, 2], clock: [3, 1], captions: ['Page 1: The city that would not lie flat', 'Pull here if a monster gets out'],
    wet: () => false
  },
  {
    noun: 'harbour', label: 'Torn down', time: 85, guns: [4, 5], rain: [24, 32], night: 1, seed: 31,
    cols: [[-43.5, -34], [-30, -20], [-15.5, -5.5]],
    rows: [[-25.5, -16.5], [-12, -3], [1.5, 10.5], [15.5, 25]],
    lanes: [-32, -17.75, 0], streets: [-14.25, -.75, 13],
    wheel: [2, 2], shore: 5.5,
    piers: [[5.5, 31, -23.5, -15.5], [5.5, 31, -3.5, 4.5], [5.5, 31, 15, 23]],
    island: [40, -13, 5], channels: [-12.6, 12, 25.6],
    captions: ['Page 2: The harbour after lights out', 'Please do not feed the lighthouse'],
    wet(x, z) { return x > this.shore + .3 && !this.piers.some(p => inside(x, z, p, .5)) && Math.hypot(x - this.island[0], z - this.island[1]) > this.island[2] + .4 }
  },
  {
    noun: 'page', label: 'Scissors', time: 150, guns: [1e9, 0], rain: [1e9, 1e9], night: .3, seed: 52, boss: true,
    cols: [[-43.5, -34], [34, 43.5]], rows: [[-25.5, -16], [-5, 5], [16, 25]], lanes: [], streets: [],
    captions: ['Page 3: Cut along the dotted line', 'The end?'], wet: () => false
  }
]
