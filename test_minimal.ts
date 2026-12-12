const fn = (cb: (x: number) => number) => cb(1);
const result = fn((x) => {
  return x + 1;
});