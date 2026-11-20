export function Notice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className="fixed bottom-24 right-24 z-50 max-w-[360px] rounded-8 border border-line bg-white px-16 py-12 text-[12.5px] text-ink"
    >
      {message}
    </div>
  );
}
