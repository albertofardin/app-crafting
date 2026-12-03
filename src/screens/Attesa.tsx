// Schermata di attesa: onde che si allargano attorno all'ampolla, come un
// segnale NFC, finché un giocatore non avvicina il cartellino.
const Attesa = ({ onRegistro }: { onRegistro: () => void }) => (
  <div className="flex h-full flex-col items-center justify-center gap-12 text-center">
    <div className="flex flex-col items-center gap-3">
      <p className="etichetta">Laboratorio</p>
      <h1 className="titolo text-7xl">Alchemico</h1>
    </div>

    <div className="relative flex h-72 w-72 items-center justify-center">
      {[0, 0.8, 1.6].map((d) => (
        <span
          key={d}
          className="absolute inset-0 rounded-full border-2 border-primary/60 animate-onde"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
      <span className="absolute inset-10 rounded-full bg-primary/10 blur-2xl" />
      <img
        src="images/risultati/pozione.png"
        alt=""
        className="relative h-56 w-56 animate-fluttua"
      />
    </div>

    <div className="flex flex-col items-center gap-3">
      <p className="text-3xl font-semibold">
        Avvicina il tuo cartellino al lettore
      </p>
      <p className="text-lg text-muted">
        Solo chi conosce l'arte può accendere questi alambicchi
      </p>
    </div>

    <span className="absolute bottom-5 left-5 text-sm text-muted/60">v{__APP_VERSION__}</span>
    <button
      onClick={onRegistro}
      className="absolute bottom-5 right-5 rounded-full border border-white/10 px-4 py-1.5 text-sm text-muted/70"
    >
      Registro
    </button>
  </div>
);

export default Attesa;
