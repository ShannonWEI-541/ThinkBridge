// Resolve Windows junctions before Next compares the project and output paths.
import {realpathSync} from "node:fs";
process.chdir(realpathSync(process.cwd()));
await import("next/dist/bin/next");
