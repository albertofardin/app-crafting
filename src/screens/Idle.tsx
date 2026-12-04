// Schermata di attesa: l'emblema fluttua davanti a un bagliore viola e oro
// che "respira", finché un giocatore non avvicina il cartellino.
const Idle = ({ onLogbook }: { onLogbook: () => void }) => (
  <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
    <div className="flex flex-col items-center gap-3">
      <p className="label">Laboratorio</p>
      <h1 className="title text-7xl">Alchemico</h1>
    </div>

    <div className="relative flex h-[50vh] w-[50vh] items-center justify-center">
      <span className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgb(168_85_247/0.35),rgb(230_184_92/0.12)_55%,transparent_72%)] blur-2xl animate-breathe" />
      <img
        src="images/app/logo.png"
        alt=""
        className="relative h-full w-full animate-float"
      />
    </div>

    <div className="flex flex-col items-center gap-3">
      <p className="text-3xl font-semibold">
        Avvicina il tuo ricettario al lettore
      </p>
      <p className="text-lg text-muted">
        Solo chi conosce l'arte può accendere questi alambicchi
      </p>
    </div>

    <span className="absolute bottom-5 left-5 text-sm text-muted/60">
      v{__APP_VERSION__}
    </span>
    <button
      onClick={onLogbook}
      className="absolute bottom-5 right-5 rounded-full border border-white/10 px-4 py-1.5 text-sm text-muted/70"
    >
      Registro
    </button>
  </div>
);

export default Idle;
