import { appIcon } from "@/lib/app-icon";

/** App icons for the web app manifest: /icons/192.png, /icons/512.png and /icons/maskable-512.png. */
const SIZES: Record<string, number> = {
  "192.png": 192,
  "512.png": 512,
  "maskable-512.png": 512,
};

export const dynamic = "force-static";

export function generateStaticParams() {
  return Object.keys(SIZES).map((file) => ({ file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const size = SIZES[file];
  if (!size) return new Response("Not found", { status: 404 });
  return appIcon(size);
}
