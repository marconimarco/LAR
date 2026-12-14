export interface ItalianProvinceDef {
  code: string;
  name: string;
  lat: number;
  lng: number;
}

export interface ItalianRegionDef {
  id: string;
  name: string;
  macroArea: 'Nord-Ovest' | 'Nord-Est' | 'Centro' | 'Sud' | 'Isole';
  polygon: Array<[number, number]>;
  labelLatLng: [number, number];
  provinces: ItalianProvinceDef[];
}

export interface ProjectedPoint {
  x: number;
  y: number;
}

export interface ProjectedRegion extends ItalianRegionDef {
  path: string;
  labelPoint: ProjectedPoint;
  zoomViewBox: string;
  zoomBox: { x: number; y: number; width: number; height: number };
}

export const ITALY_MAP_VIEWBOX = '0 0 600 700';

export function projectLatLng(lat: number, lng: number): ProjectedPoint {
  const x = (lng - 6.6) * 44.6 + 34;
  const y = (47.1 - lat) * 60 + 32;
  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

const RAW_REGIONS: ItalianRegionDef[] = [
  {
    id: 'valle-daosta',
    name: 'Valle d’Aosta',
    macroArea: 'Nord-Ovest',
    polygon: [
      [45.95, 6.8],
      [45.98, 7.85],
      [45.6, 7.9],
      [45.55, 7.15],
      [45.75, 6.8],
    ],
    labelLatLng: [45.77, 7.36],
    provinces: [{ code: 'AO', name: 'Aosta', lat: 45.7372, lng: 7.3206 }],
  },
  {
    id: 'piemonte',
    name: 'Piemonte',
    macroArea: 'Nord-Ovest',
    polygon: [
      [46.46, 8.4],
      [46.0, 8.7],
      [45.45, 8.85],
      [44.85, 8.95],
      [44.65, 9.2],
      [44.45, 8.6],
      [44.4, 8.15],
      [44.1, 7.95],
      [44.12, 7.5],
      [44.65, 6.95],
      [45.1, 6.65],
      [45.55, 7.15],
      [45.6, 7.9],
      [45.98, 7.85],
      [46.3, 8.05],
    ],
    labelLatLng: [44.96, 7.92],
    provinces: [
      { code: 'TO', name: 'Torino', lat: 45.0703, lng: 7.6869 },
      { code: 'CN', name: 'Cuneo', lat: 44.3845, lng: 7.5427 },
      { code: 'AT', name: 'Asti', lat: 44.9008, lng: 8.2064 },
      { code: 'AL', name: 'Alessandria', lat: 44.9125, lng: 8.6152 },
      { code: 'NO', name: 'Novara', lat: 45.4469, lng: 8.6222 },
      { code: 'VC', name: 'Vercelli', lat: 45.3202, lng: 8.4185 },
      { code: 'BI', name: 'Biella', lat: 45.5629, lng: 8.0583 },
      { code: 'VB', name: 'Verbano-Cusio-Ossola', lat: 45.9216, lng: 8.5516 },
    ],
  },
  {
    id: 'liguria',
    name: 'Liguria',
    macroArea: 'Nord-Ovest',
    polygon: [
      [43.79, 7.6],
      [44.12, 7.5],
      [44.1, 7.95],
      [44.4, 8.15],
      [44.45, 8.6],
      [44.65, 9.2],
      [44.45, 9.75],
      [44.1, 10.02],
      [44.04, 9.96],
      [44.32, 9.22],
      [44.4, 8.9],
      [44.1, 8.28],
    ],
    labelLatLng: [44.3, 8.85],
    provinces: [
      { code: 'GE', name: 'Genova', lat: 44.4056, lng: 8.9463 },
      { code: 'IM', name: 'Imperia', lat: 43.8897, lng: 8.0395 },
      { code: 'SV', name: 'Savona', lat: 44.3091, lng: 8.4772 },
      { code: 'SP', name: 'La Spezia', lat: 44.1025, lng: 9.8241 },
    ],
  },
  {
    id: 'lombardia',
    name: 'Lombardia',
    macroArea: 'Nord-Ovest',
    polygon: [
      [46.55, 10.25],
      [46.35, 10.65],
      [45.85, 10.72],
      [45.15, 10.9],
      [45.02, 11.4],
      [45.0, 10.4],
      [45.1, 9.6],
      [44.85, 8.95],
      [45.45, 8.85],
      [46.0, 8.7],
      [46.2, 9.15],
      [46.5, 9.35],
      [46.6, 10.1],
    ],
    labelLatLng: [45.64, 9.68],
    provinces: [
      { code: 'MI', name: 'Milano', lat: 45.4642, lng: 9.19 },
      { code: 'BS', name: 'Brescia', lat: 45.5416, lng: 10.2118 },
      { code: 'BG', name: 'Bergamo', lat: 45.6983, lng: 9.6773 },
      { code: 'CO', name: 'Como', lat: 45.8081, lng: 9.0852 },
      { code: 'VA', name: 'Varese', lat: 45.8206, lng: 8.8251 },
      { code: 'PV', name: 'Pavia', lat: 45.1847, lng: 9.1582 },
      { code: 'MN', name: 'Mantova', lat: 45.1564, lng: 10.7914 },
      { code: 'CR', name: 'Cremona', lat: 45.1332, lng: 10.0227 },
      { code: 'LC', name: 'Lecco', lat: 45.8566, lng: 9.3977 },
      { code: 'LO', name: 'Lodi', lat: 45.3143, lng: 9.5037 },
      { code: 'MB', name: 'Monza e Brianza', lat: 45.5845, lng: 9.2744 },
      { code: 'SO', name: 'Sondrio', lat: 46.1699, lng: 9.8788 },
    ],
  },
  {
    id: 'trentino-alto-adige',
    name: 'Trentino-Alto Adige',
    macroArea: 'Nord-Est',
    polygon: [
      [47.08, 12.2],
      [46.75, 12.4],
      [46.4, 11.9],
      [46.02, 11.75],
      [45.72, 11.0],
      [45.85, 10.72],
      [46.35, 10.65],
      [46.55, 10.25],
      [46.85, 10.5],
      [47.02, 11.45],
    ],
    labelLatLng: [46.44, 11.35],
    provinces: [
      { code: 'TN', name: 'Trento', lat: 46.0748, lng: 11.1217 },
      { code: 'BZ', name: 'Bolzano', lat: 46.4983, lng: 11.3548 },
    ],
  },
  {
    id: 'veneto',
    name: 'Veneto',
    macroArea: 'Nord-Est',
    polygon: [
      [46.65, 12.6],
      [46.2, 12.7],
      [45.8, 12.88],
      [45.64, 13.08],
      [45.4, 12.35],
      [44.95, 12.5],
      [44.85, 11.95],
      [45.02, 11.4],
      [45.15, 10.9],
      [45.85, 10.72],
      [46.02, 11.75],
      [46.4, 11.9],
      [46.75, 12.4],
    ],
    labelLatLng: [45.68, 11.9],
    provinces: [
      { code: 'VE', name: 'Venezia', lat: 45.4408, lng: 12.3155 },
      { code: 'VR', name: 'Verona', lat: 45.4384, lng: 10.9916 },
      { code: 'PD', name: 'Padova', lat: 45.4064, lng: 11.8768 },
      { code: 'TV', name: 'Treviso', lat: 45.6669, lng: 12.243 },
      { code: 'VI', name: 'Vicenza', lat: 45.5455, lng: 11.5354 },
      { code: 'BL', name: 'Belluno', lat: 46.1425, lng: 12.2167 },
      { code: 'RO', name: 'Rovigo', lat: 45.0703, lng: 11.7905 },
    ],
  },
  {
    id: 'friuli-venezia-giulia',
    name: 'Friuli-Venezia Giulia',
    macroArea: 'Nord-Est',
    polygon: [
      [46.65, 13.7],
      [46.3, 13.65],
      [45.65, 13.88],
      [45.58, 13.75],
      [45.76, 13.45],
      [45.64, 13.08],
      [45.8, 12.88],
      [46.2, 12.7],
      [46.65, 12.6],
    ],
    labelLatLng: [46.15, 13.15],
    provinces: [
      { code: 'TS', name: 'Trieste', lat: 45.6495, lng: 13.7768 },
      { code: 'UD', name: 'Udine', lat: 46.0711, lng: 13.2346 },
      { code: 'PN', name: 'Pordenone', lat: 45.9569, lng: 12.6605 },
      { code: 'GO', name: 'Gorizia', lat: 45.9409, lng: 13.6217 },
    ],
  },
  {
    id: 'emilia-romagna',
    name: 'Emilia-Romagna',
    macroArea: 'Nord-Est',
    polygon: [
      [45.1, 9.6],
      [45.0, 10.4],
      [45.02, 11.4],
      [44.85, 11.95],
      [44.95, 12.5],
      [44.5, 12.3],
      [44.08, 12.58],
      [43.96, 12.76],
      [43.82, 12.32],
      [43.92, 11.95],
      [44.15, 11.3],
      [44.18, 10.65],
      [44.45, 9.75],
      [44.65, 9.2],
      [44.85, 8.95],
    ],
    labelLatLng: [44.56, 11.08],
    provinces: [
      { code: 'PC', name: 'Piacenza', lat: 45.0526, lng: 9.693 },
      { code: 'PR', name: 'Parma', lat: 44.8015, lng: 10.3279 },
      { code: 'RE', name: 'Reggio Emilia', lat: 44.6989, lng: 10.6297 },
      { code: 'MO', name: 'Modena', lat: 44.6471, lng: 10.9252 },
      { code: 'BO', name: 'Bologna', lat: 44.4949, lng: 11.3426 },
      { code: 'FE', name: 'Ferrara', lat: 44.8381, lng: 11.6198 },
      { code: 'RA', name: 'Ravenna', lat: 44.4184, lng: 12.2035 },
      { code: 'FC', name: 'Forlì-Cesena', lat: 44.2227, lng: 12.0407 },
      { code: 'RN', name: 'Rimini', lat: 44.0678, lng: 12.5695 },
    ],
  },
  {
    id: 'toscana',
    name: 'Toscana',
    macroArea: 'Centro',
    polygon: [
      [44.45, 9.75],
      [44.18, 10.65],
      [44.15, 11.3],
      [43.92, 11.95],
      [43.65, 12.22],
      [43.25, 12.02],
      [42.82, 11.92],
      [42.38, 11.45],
      [42.42, 11.12],
      [42.95, 10.52],
      [43.55, 10.3],
      [44.04, 9.96],
      [44.1, 10.02],
    ],
    labelLatLng: [43.48, 11.1],
    provinces: [
      { code: 'FI', name: 'Firenze', lat: 43.7696, lng: 11.2558 },
      { code: 'SI', name: 'Siena', lat: 43.3188, lng: 11.3308 },
      { code: 'AR', name: 'Arezzo', lat: 43.4633, lng: 11.8796 },
      { code: 'PI', name: 'Pisa', lat: 43.7228, lng: 10.4017 },
      { code: 'LU', name: 'Lucca', lat: 43.8429, lng: 10.5027 },
      { code: 'LI', name: 'Livorno', lat: 43.5485, lng: 10.3106 },
      { code: 'GR', name: 'Grosseto', lat: 42.7635, lng: 11.1124 },
      { code: 'MS', name: 'Massa-Carrara', lat: 44.0354, lng: 10.1394 },
      { code: 'PT', name: 'Pistoia', lat: 43.9303, lng: 10.9079 },
      { code: 'PO', name: 'Prato', lat: 43.8777, lng: 11.1022 },
    ],
  },
  {
    id: 'umbria',
    name: 'Umbria',
    macroArea: 'Centro',
    polygon: [
      [43.65, 12.22],
      [43.45, 12.6],
      [42.9, 12.95],
      [42.48, 12.9],
      [42.45, 12.25],
      [42.82, 11.92],
      [43.25, 12.02],
    ],
    labelLatLng: [42.98, 12.48],
    provinces: [
      { code: 'PG', name: 'Perugia', lat: 43.1107, lng: 12.3908 },
      { code: 'TR', name: 'Terni', lat: 42.5636, lng: 12.6427 },
    ],
  },
  {
    id: 'marche',
    name: 'Marche',
    macroArea: 'Centro',
    polygon: [
      [43.96, 12.76],
      [43.62, 13.52],
      [43.18, 13.8],
      [42.86, 13.92],
      [42.72, 13.28],
      [42.9, 12.95],
      [43.45, 12.6],
      [43.65, 12.22],
      [43.92, 11.95],
      [43.82, 12.32],
    ],
    labelLatLng: [43.38, 13.18],
    provinces: [
      { code: 'AN', name: 'Ancona', lat: 43.6158, lng: 13.5189 },
      { code: 'PU', name: 'Pesaro e Urbino', lat: 43.9102, lng: 12.9133 },
      { code: 'MC', name: 'Macerata', lat: 43.2989, lng: 13.4533 },
      { code: 'FM', name: 'Fermo', lat: 43.1605, lng: 13.7186 },
      { code: 'AP', name: 'Ascoli Piceno', lat: 42.8537, lng: 13.5749 },
    ],
  },
  {
    id: 'lazio',
    name: 'Lazio',
    macroArea: 'Centro',
    polygon: [
      [42.82, 11.92],
      [42.45, 12.25],
      [42.48, 12.9],
      [42.65, 13.35],
      [42.15, 13.3],
      [41.75, 13.95],
      [41.22, 13.82],
      [41.24, 13.25],
      [41.45, 12.62],
      [41.95, 12.05],
      [42.38, 11.45],
    ],
    labelLatLng: [41.98, 12.68],
    provinces: [
      { code: 'RM', name: 'Roma', lat: 41.9028, lng: 12.4964 },
      { code: 'VT', name: 'Viterbo', lat: 42.4207, lng: 12.1077 },
      { code: 'RI', name: 'Rieti', lat: 42.4048, lng: 12.8573 },
      { code: 'LT', name: 'Latina', lat: 41.4676, lng: 12.9036 },
      { code: 'FR', name: 'Frosinone', lat: 41.6401, lng: 13.3511 },
    ],
  },
  {
    id: 'abruzzo',
    name: 'Abruzzo',
    macroArea: 'Sud',
    polygon: [
      [42.86, 13.92],
      [42.45, 14.22],
      [42.08, 14.78],
      [41.78, 14.52],
      [41.72, 14.0],
      [41.75, 13.95],
      [42.15, 13.3],
      [42.65, 13.35],
      [42.72, 13.28],
    ],
    labelLatLng: [42.22, 13.86],
    provinces: [
      { code: 'AQ', name: 'L’Aquila', lat: 42.3498, lng: 13.3995 },
      { code: 'PE', name: 'Pescara', lat: 42.4618, lng: 14.2161 },
      { code: 'TE', name: 'Teramo', lat: 42.6589, lng: 13.7044 },
      { code: 'CH', name: 'Chieti', lat: 42.3512, lng: 14.1674 },
    ],
  },
  {
    id: 'molise',
    name: 'Molise',
    macroArea: 'Sud',
    polygon: [
      [42.08, 14.78],
      [41.95, 15.15],
      [41.55, 15.1],
      [41.42, 14.5],
      [41.48, 14.05],
      [41.72, 14.0],
      [41.78, 14.52],
    ],
    labelLatLng: [41.68, 14.58],
    provinces: [
      { code: 'CB', name: 'Campobasso', lat: 41.5603, lng: 14.6627 },
      { code: 'IS', name: 'Isernia', lat: 41.5892, lng: 14.2297 },
    ],
  },
  {
    id: 'campania',
    name: 'Campania',
    macroArea: 'Sud',
    polygon: [
      [41.48, 14.05],
      [41.42, 14.5],
      [41.32, 15.15],
      [40.92, 15.48],
      [40.32, 15.72],
      [40.02, 15.62],
      [40.0, 15.25],
      [40.42, 14.98],
      [40.62, 14.32],
      [40.85, 14.05],
      [41.22, 13.82],
    ],
    labelLatLng: [40.88, 14.78],
    provinces: [
      { code: 'NA', name: 'Napoli', lat: 40.8518, lng: 14.2681 },
      { code: 'SA', name: 'Salerno', lat: 40.6824, lng: 14.7681 },
      { code: 'CE', name: 'Caserta', lat: 41.0721, lng: 14.3311 },
      { code: 'AV', name: 'Avellino', lat: 40.9143, lng: 14.7906 },
      { code: 'BN', name: 'Benevento', lat: 41.1298, lng: 14.7826 },
    ],
  },
  {
    id: 'puglia',
    name: 'Puglia',
    macroArea: 'Sud',
    polygon: [
      [41.95, 15.15],
      [41.92, 16.18],
      [41.5, 15.95],
      [41.22, 16.55],
      [41.05, 17.15],
      [40.62, 18.02],
      [40.15, 18.5],
      [39.79, 18.36],
      [39.95, 18.05],
      [40.48, 17.22],
      [40.42, 16.86],
      [40.85, 16.25],
      [41.15, 15.45],
      [41.55, 15.1],
    ],
    labelLatLng: [41.02, 16.72],
    provinces: [
      { code: 'BA', name: 'Bari', lat: 41.1171, lng: 16.8719 },
      { code: 'FG', name: 'Foggia', lat: 41.4622, lng: 15.5446 },
      { code: 'BT', name: 'Barletta-Andria-Trani', lat: 41.2275, lng: 16.2952 },
      { code: 'TA', name: 'Taranto', lat: 40.4644, lng: 17.247 },
      { code: 'BR', name: 'Brindisi', lat: 40.6327, lng: 17.9418 },
      { code: 'LE', name: 'Lecce', lat: 40.3515, lng: 18.175 },
    ],
  },
  {
    id: 'basilicata',
    name: 'Basilicata',
    macroArea: 'Sud',
    polygon: [
      [41.15, 15.45],
      [40.85, 16.25],
      [40.42, 16.86],
      [40.15, 16.65],
      [39.96, 16.15],
      [39.92, 15.7],
      [40.02, 15.62],
      [40.32, 15.72],
      [40.92, 15.48],
      [41.32, 15.15],
    ],
    labelLatLng: [40.54, 16.05],
    provinces: [
      { code: 'PZ', name: 'Potenza', lat: 40.6404, lng: 15.8056 },
      { code: 'MT', name: 'Matera', lat: 40.6664, lng: 16.6043 },
    ],
  },
  {
    id: 'calabria',
    name: 'Calabria',
    macroArea: 'Sud',
    polygon: [
      [40.15, 16.65],
      [39.7, 16.52],
      [39.42, 17.15],
      [38.95, 17.12],
      [38.8, 16.6],
      [38.35, 16.52],
      [37.92, 16.05],
      [37.95, 15.63],
      [38.24, 15.65],
      [38.7, 16.02],
      [39.15, 16.05],
      [39.92, 15.7],
      [39.96, 16.15],
    ],
    labelLatLng: [39.04, 16.46],
    provinces: [
      { code: 'CS', name: 'Cosenza', lat: 39.2983, lng: 16.2537 },
      { code: 'CZ', name: 'Catanzaro', lat: 38.9098, lng: 16.5877 },
      { code: 'KR', name: 'Crotone', lat: 39.0808, lng: 17.1271 },
      { code: 'VV', name: 'Vibo Valentia', lat: 38.6762, lng: 16.1004 },
      { code: 'RC', name: 'Reggio Calabria', lat: 38.1113, lng: 15.6473 },
    ],
  },
  {
    id: 'sicilia',
    name: 'Sicilia',
    macroArea: 'Isole',
    polygon: [
      [38.26, 15.64],
      [37.55, 15.15],
      [37.05, 15.32],
      [36.68, 15.12],
      [36.98, 14.32],
      [37.3, 13.55],
      [37.62, 12.6],
      [37.95, 12.45],
      [38.18, 13.05],
      [38.05, 13.95],
      [38.22, 14.95],
    ],
    labelLatLng: [37.56, 14.12],
    provinces: [
      { code: 'PA', name: 'Palermo', lat: 38.1157, lng: 13.3615 },
      { code: 'CT', name: 'Catania', lat: 37.5079, lng: 15.083 },
      { code: 'ME', name: 'Messina', lat: 38.1938, lng: 15.554 },
      { code: 'SR', name: 'Siracusa', lat: 37.0755, lng: 15.2866 },
      { code: 'RG', name: 'Ragusa', lat: 36.9269, lng: 14.7255 },
      { code: 'AG', name: 'Agrigento', lat: 37.3111, lng: 13.5765 },
      { code: 'TP', name: 'Trapani', lat: 38.0176, lng: 12.5365 },
      { code: 'CL', name: 'Caltanissetta', lat: 37.4901, lng: 14.0629 },
      { code: 'EN', name: 'Enna', lat: 37.5676, lng: 14.2795 },
    ],
  },
  {
    id: 'sardegna',
    name: 'Sardegna',
    macroArea: 'Isole',
    polygon: [
      [41.24, 9.25],
      [40.92, 9.65],
      [40.32, 9.75],
      [39.75, 9.68],
      [39.12, 9.55],
      [38.88, 8.85],
      [39.1, 8.38],
      [39.75, 8.42],
      [40.45, 8.35],
      [40.95, 8.2],
    ],
    labelLatLng: [40.06, 9.05],
    provinces: [
      { code: 'CA', name: 'Cagliari', lat: 39.2238, lng: 9.1217 },
      { code: 'SS', name: 'Sassari', lat: 40.7259, lng: 8.5557 },
      { code: 'NU', name: 'Nuoro', lat: 40.321, lng: 9.3311 },
      { code: 'OR', name: 'Oristano', lat: 39.9062, lng: 8.5884 },
      { code: 'SU', name: 'Sud Sardegna', lat: 39.1665, lng: 8.5218 },
    ],
  },
];

export const ITALIAN_REGIONS: ProjectedRegion[] = RAW_REGIONS.map((reg) => {
  const projectedVertices = reg.polygon.map(([lat, lng]) => projectLatLng(lat, lng));
  const path =
    projectedVertices
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x} ${pt.y}`)
      .join(' ') + ' Z';

  const xs = projectedVertices.map((p) => p.x);
  const ys = projectedVertices.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const padX = Math.max(18, rawW * 0.16);
  const padY = Math.max(16, rawH * 0.18);

  const minBoxW = 110;
  const minBoxH = 95;
  const width = Math.max(minBoxW, rawW + padX * 2);
  const height = Math.max(minBoxH, rawH + padY * 2);

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const boxX = Number(Math.max(0, Math.min(600 - width, centerX - width / 2)).toFixed(1));
  const boxY = Number(Math.max(0, Math.min(700 - height, centerY - height / 2)).toFixed(1));
  const boxW = Number(width.toFixed(1));
  const boxH = Number(height.toFixed(1));

  return {
    ...reg,
    path,
    labelPoint: projectLatLng(reg.labelLatLng[0], reg.labelLatLng[1]),
    zoomBox: { x: boxX, y: boxY, width: boxW, height: boxH },
    zoomViewBox: `${boxX} ${boxY} ${boxW} ${boxH}`,
  };
});

export interface FlatProvinceEntry extends ItalianProvinceDef {
  regionId: string;
  regionName: string;
}

export const ALL_ITALIAN_PROVINCES: FlatProvinceEntry[] = ITALIAN_REGIONS.flatMap((reg) =>
  reg.provinces.map((prov) => ({
    ...prov,
    regionId: reg.id,
    regionName: reg.name,
  }))
);

const PROVINCE_LOOKUP = new Map<string, FlatProvinceEntry>(
  ALL_ITALIAN_PROVINCES.map((p) => [p.code.toUpperCase(), p])
);

const REGION_BY_ID = new Map<string, ProjectedRegion>(
  ITALIAN_REGIONS.map((r) => [r.id, r])
);

export function getRegionById(regionId: string): ProjectedRegion | undefined {
  return REGION_BY_ID.get(regionId);
}

export function getProvinceInfo(code: string): FlatProvinceEntry | undefined {
  return PROVINCE_LOOKUP.get(code.trim().toUpperCase());
}

export function getRegionForProvince(provinceCode: string): ProjectedRegion | undefined {
  const info = getProvinceInfo(provinceCode);
  return info ? REGION_BY_ID.get(info.regionId) : undefined;
}
