import { ReactRefresh } from "@backend/ssr/react-refresh";
import reactServer from "react-dom/server";
import { Script } from "@backend/ssr/script";
import { Link } from "@backend/ssr/link";
import { Version } from "@backend/ssr/version";

const { renderToString } = reactServer;
export const renderer = async ({ entry }: { entry: string }) => {
  return renderToString(
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <Link href="/src/frontend/styles/global.css" rel="stylesheet" />
        <ReactRefresh />
        {/* Load Office JavaScript API */}
        <script
          type="text/javascript"
          src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"
        ></script>
      </head>
      <body className="flex h-screen flex-col">
        <noscript>You need to enable JavaScript to run this app.</noscript>

        <Version className="[--version-height: --spacing(4)] h-[var(--version-height)] text-center font-mono text-xs" />

        <div id="root" className="h-[calc(100vh-(var(--version-height)))]" />

        <Script src={entry}></Script>
      </body>
    </html>,
  );
};
