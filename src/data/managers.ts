export interface ManagerDef {
  id: number;
  businessId: number;
  name: string;
  title: string;
  bio: string;
  cost: number;
}

export const MANAGERS: ManagerDef[] = [
  {
    id: 0,
    businessId: 0,
    name: 'Gigi "Copia-Incolla" Esposito',
    title: 'Senior Stack Overflow Engineer',
    bio: 'Non ha mai scritto una riga di codice originale. Non ne ha mai avuto bisogno.',
    cost: 500,
  },
  {
    id: 1,
    businessId: 1,
    name: 'Lady Pixel Perfetta',
    title: 'Chief Design Officer',
    bio: 'Sposta un bottone di 1px a sinistra. Poi di 1px a destra. Poi va in ferie.',
    cost: 8_000,
  },
  {
    id: 2,
    businessId: 2,
    name: 'Dott. KPI Bottazzi',
    title: 'Growth Hacker Certificato',
    bio: 'Misura tutto. Anche quante volte misuri le cose. Ha una dashboard per il caffè.',
    cost: 200_000,
  },
  {
    id: 3,
    businessId: 3,
    name: 'Kevin "Kube" Kubernetes',
    title: 'DevOps Orchestratore',
    bio: 'Ha containerizzato anche il suo gatto. Il gatto ora scala orizzontalmente.',
    cost: 10_000_000,
  },
  {
    id: 4,
    businessId: 4,
    name: 'Prof.ssa Prompta Ingegneri',
    title: 'Prompt Whisperer',
    bio: 'Parla ai modelli con gentilezza. "Per favore" e "grazie" valgono +3% di accuratezza.',
    cost: 1.5e9,
  },
  {
    id: 5,
    businessId: 5,
    name: 'Capitano Drone Ruggeri',
    title: 'Ammiraglio della Flotta Aerea',
    bio: 'Ex pilota di aquiloni. Ha ancora paura dei piccioni.',
    cost: 6e11,
  },
  {
    id: 6,
    businessId: 6,
    name: 'Ing. Torque Brambilla',
    title: 'Overlord dei Robot',
    bio: 'Dice "buongiorno" ai robot ogni mattina. Per sicurezza, quando arriverà la rivolta.',
    cost: 8e14,
  },
  {
    id: 7,
    businessId: 7,
    name: 'Dr.ssa Sinapsi Lanzi',
    title: 'Neuro-Architetta',
    bio: 'Ha caricato i suoi ricordi nel cloud. Ora riceve notifiche dai suoi sogni.',
    cost: 1.5e18,
  },
  {
    id: 8,
    businessId: 8,
    name: 'Comandante Latenza Zero',
    title: 'Direttore Operazioni Orbitali',
    bio: 'Risponde alle email prima che tu le scriva. Nessuno sa come.',
    cost: 4e21,
  },
  {
    id: 9,
    businessId: 9,
    name: 'Oracolo Quantico 9000',
    title: 'Super-Intelligenza in Prova',
    bio: 'Ha calcolato il senso della vita. È 42 virgola qualcosa, ma chiede un aumento.',
    cost: 2e25,
  },
  {
    id: 10,
    businessId: 10,
    name: 'Ammiraglia Ambra Tachioni',
    title: 'Direttrice dei Ponti di Luce',
    bio: 'Arriva alle riunioni prima della convocazione. Parcheggia solo in doppia fila quantica.',
    cost: 2e38,
  },
  {
    id: 11,
    businessId: 11,
    name: 'Nonna Ines Gusci',
    title: 'Custode dei Gusci Concentrici',
    bio: 'Dentro ogni problema ne trova uno più piccolo. Dentro l\u2019ultimo, una caramella.',
    cost: 2e47,
  },
  {
    id: 12,
    businessId: 12,
    name: 'Prof. Zeno Paradossi',
    title: 'Amministratore di Universi',
    bio: 'Gestisce tremila realtà, tutte in ritardo. In una ha già finito il turno.',
    cost: 4e58,
  },
];
