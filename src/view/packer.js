// Runs pack.js in a worker, so several cores share the work while the page stays free.
import { pack } from './pack.js';

onmessage = ({ data: { id, arrays, count } }) => {
  const made = pack(arrays, count);
  postMessage({ id, ...made }, [made.index.buffer, ...made.arrays.map((a) => a.buffer)]);
};
