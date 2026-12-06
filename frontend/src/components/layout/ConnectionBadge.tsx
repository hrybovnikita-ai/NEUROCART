export default function ConnectionBadge({
  label,
  status,
}: {
  label: string;
  status: boolean | null;
}) {
  const text = status === null ? "Checking" : status ? "Online" : "Offline";
  const color =
    status === null
      ? "border-white/10 bg-white/5 text-zinc-400"
      : status
        ? "border-lime-500/25 bg-lime-500/5 text-lime-300"
        : "border-amber-500/20 bg-amber-500/5 text-amber-300";

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-[25px] border px-3 py-2 text-[11px] ${color}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${status === null ? "bg-zinc-500" : status ? "bg-lime-400 shadow-[0_0_8px_#a3e635]" : "bg-amber-400"}`}
      />
      {label} {text}
    </span>
  );
}