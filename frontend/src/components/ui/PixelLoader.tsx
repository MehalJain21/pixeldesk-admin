export default function PixelLoader({ text = "LOADING" }: { text?: string }) {
  return (
    <div className="flex flex-col items-center gap-5 py-10">
      <div className="px-loader flex items-end gap-3">
        <span />
        <span />
        <span />
        <span />
      </div>
      <p className="animate-pulse font-pixel text-xs text-sun">{text}...</p>
    </div>
  );
}