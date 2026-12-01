import type { NextConfig } from "next";
import { copyFile, mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { discoverSkillGuides } from "./src/server/skill-guide-discovery.ts";
import { skillGuideSnapshotPath } from "./src/server/skill-guide-store.ts";
// ZIPs and offline pages embed these modules as source even when the engine also bundles them.
const receiver = "./src/domain/inspection-receiver.mjs";
const recoverySource = [receiver, "./src/domain/markdown-section.mjs"];
const starterSource = [receiver, "./src/domain/inspection-starters.mjs"];
const bookingMemoSource = "./src/domain/booking-memo.mjs";
const distDir = process.env.STUDIO_NEXT_DIR || ".next";
const guideSnapshot = `./${distDir}/${skillGuideSnapshotPath}`;
const config: NextConfig = {
  reactStrictMode: true, poweredByHeader: false, devIndicators: false, distDir,
  webpack(config, {isServer, webpack}) {
    // PptxGenJS also ships a Node writer. Browser downloads use its Uint8Array writer.
    if (!isServer) config.plugins.push(new webpack.IgnorePlugin({
      resourceRegExp: /^node:(fs|https)$/,
      contextRegExp: /[\\/]pptxgenjs[\\/]dist$/,
    }));
    return config;
  },
  compiler: {
    async runAfterProductionCompile({ projectDir, distDir }) {
      const source = join(projectDir, "docs", "skill-books");
      const snapshot = join(distDir, skillGuideSnapshotPath);
      await mkdir(snapshot, { recursive: true });
      const entries = await readdir(source, { withFileTypes: true }).catch(error => {
        if (error.code === "ENOENT") return [];
        throw error;
      });
      const isGuideInput = (name: string) => /(?:\.html|\.meta\.json)$/i.test(name);
      const inputs = new Set(entries.filter(file => file.isFile() && isGuideInput(file.name)).map(file => file.name));
      for (const name of await readdir(snapshot)) {
        if (isGuideInput(name) && !inputs.has(name)) {
          await unlink(join(snapshot, name));
        }
      }
      for (const name of inputs) {
        await copyFile(join(source, name), join(snapshot, name));
      }
      const guides = await discoverSkillGuides(snapshot);
      await writeFile(join(snapshot, "catalog.json"), JSON.stringify(guides), "utf8");
    },
  },
  outputFileTracingIncludes: {
    "/skill-books/*": [`${guideSnapshot}/catalog.json`, `${guideSnapshot}/*.[hH][tT][mM][lL]`],
    "/api/studio": [...recoverySource, "./src/domain/inspection-starters.mjs", bookingMemoSource, "./src/domain/booking-memo.test.mjs", `${guideSnapshot}/catalog.json`],
    "/examples/booking-memo.html": [bookingMemoSource],
    "/examples/equipment-inspection.html": [receiver],
    "/examples/equipment-inspection-recovery.html": recoverySource,
    "/examples/equipment-inspection-starters.html": starterSource,
  },
};
export default config;
