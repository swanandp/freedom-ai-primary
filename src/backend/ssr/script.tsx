/**
 * @reference https://github.com/honojs/honox/blob/e66a876e411f4b01362e7588e6ee29ca39b41152/src/server/components/script.tsx
 */
import type { Manifest } from "vite";

type Options = {
  src: string;
  async?: boolean;
  prod?: boolean;
  manifest?: Manifest;
  nonce?: string;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const Script = (options: Options): any => {
  const src = options.src;
  if (options.prod ?? import.meta.env.PROD) {
    let manifest: Manifest | undefined = options.manifest;
    if (!manifest) {
      const MANIFEST = import.meta.glob<{ default: Manifest }>(
        "/dist/.vite/manifest.json",
        {
          eager: true,
        },
      );
      for (const [, manifestFile] of Object.entries(MANIFEST)) {
        if (manifestFile["default"]) {
          manifest = manifestFile["default"];
          break;
        }
      }
    }
    if (manifest) {
      const scriptInManifest = manifest[src.replace(/^\//, "")];
      if (scriptInManifest) {
        return (
          <script
            type="module"
            async={!!options.async}
            src={`/${scriptInManifest.file}`}
            nonce={options.nonce}
          ></script>
        );
      }
    }
    return <></>;
  } else {
    return (
      <script
        type="module"
        async={!!options.async}
        src={src}
        nonce={options.nonce}
      ></script>
    );
  }
};
