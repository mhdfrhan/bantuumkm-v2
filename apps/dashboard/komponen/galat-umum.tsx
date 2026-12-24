export const GalatUmum = ({ pesan }: { pesan: string | null }) => (
  <p role="alert" className="rounded-2xl bg-peach font-bold not-empty:animate-goyang not-empty:px-5 not-empty:py-3.5">{pesan}</p>
);
