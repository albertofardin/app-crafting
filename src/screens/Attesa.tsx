const Attesa = ({ onRegistro }: { onRegistro: () => void }) => (
  <div className="flex h-full flex-col items-center justify-center gap-10 text-center">
    <h1 className="titolo text-6xl">Laboratorio Alchemico</h1>
    <div className="relative flex h-56 w-56 items-center justify-center">
      <div className="absolute inset-0 animate-ping rounded-full border-2 border-primary/40 [animation-duration:2.5s]" />
      <div className="absolute inset-4 rounded-full border-2 border-primary/60" />
      <img src="images/risultati/pozione.svg" alt="" className="h-40 w-40" />
    </div>
    <p className="font-title text-2xl tracking-wider">
      Avvicina il tuo ricettario al lettore
    </p>
    <p className="max-w-xl italic text-muted">
      Solo chi conosce l'arte può accendere questi alambicchi.
    </p>
    <button
      onClick={onRegistro}
      className="absolute bottom-4 right-4 rounded border border-border/60 px-3 py-1 font-title text-sm text-muted/60"
    >
      Registro
    </button>
  </div>
);

export default Attesa;
