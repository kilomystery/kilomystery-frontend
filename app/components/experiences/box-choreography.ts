export type ModelKind = "postal" | "returns" | "explorer";

type Placement = {
  asset: string;
  position: readonly [x: number, y: number, z: number];
  start: readonly [x: number, z: number];
  rotation: readonly [pitch: number, yaw: number, roll: number];
  size: number;
  offset: number;
};

export const explorerDimensions = [80,40,40] as const;

export const sceneImages: Record<ModelKind,string> = {
  postal:"/amazon-returns/postal-2.2.webp",
  returns:"/amazon-returns/kraft-2.2.webp",
  explorer:"/amazon-returns/explorer-2.2.webp",
};

const arrange = (
  asset: string,position: Placement["position"],start: Placement["start"],
  rotation: Placement["rotation"],size: number,offset: number,
): Placement => ({asset,position,start,rotation,size,offset});

export const outing: Record<ModelKind,readonly Placement[]> = {
  postal:[
    arrange("large-carton",[-1.52,3.11,.22],[-.63,.24],[.16,.40,.14],1.21,.015),
    arrange("gray-mailer",[-.87,3.76,-.28],[-.52,-.21],[.94,-.26,-.36],1.20,.108),
    arrange("small-carton",[.33,3.88,-.38],[.16,-.42],[.30,.54,-.14],1.20,.055),
    arrange("white-mailer",[1.46,3.62,-.21],[.64,-.43],[1.05,.22,-.10],1.23,.095),
    arrange("padded-envelope",[1.34,2.59,.66],[.62,.34],[.98,.03,-.30],1.02,.136),
    arrange("black-mailer",[-.40,2.62,.64],[-.17,.46],[1.15,-.2,.35],1.08,.187),
  ],
  returns:[
    arrange("headphones",[.17,3.66,-.33],[.18,-.36],[-.08,.38,-.18],1.31,.065),
    arrange("powerbank",[-1.36,3.69,.02],[-.75,-.32],[.34,-.22,.82],1.06,.100),
    arrange("ribbed-candle",[-1.39,2.68,.49],[-.68,.34],[.05,-.26,-.07],1.19,.022),
    arrange("earbud-case",[1.26,2.86,.54],[.72,.45],[.12,.08,-.26],1.18,.125),
    arrange("retail-carton",[1.50,3.67,-.51],[.82,-.36],[-.12,-.34,.25],.99,.046),
    arrange("braided-cable",[.29,2.61,.75],[.18,.58],[.51,.32,.25],1.11,.175),
    arrange("fabric-pouch",[-.52,3.07,.38],[-.31,.23],[.65,.5,-.24],.93,.198),
    arrange("small-carton",[.86,3.18,-.64],[.52,-.52],[.15,-.52,.25],.71,.013),
  ],
  explorer:[
    arrange("large-carton",[-1.55,3.51,.07],[-.71,.01],[.20,.40,.10],1.13,.025),
    arrange("white-mailer",[-.88,4.09,-.29],[-.56,-.43],[1.15,.02,-.26],1.03,.103),
    arrange("gray-mailer",[-.55,3.24,.52],[-.40,.34],[.96,-.19,.30],.99,.081),
    arrange("padded-envelope",[-1.58,2.55,.62],[-.88,.54],[.92,.31,-.27],.84,.126),
    arrange("small-carton",[-.27,3.83,-.39],[-.24,-.40],[.30,.42,.20],.75,.044),
    arrange("headphones",[.78,3.65,-.36],[.48,-.28],[.06,.31,-.16],1.15,.085),
    arrange("powerbank",[1.85,3.61,.28],[.81,.04],[.24,-.17,.71],.91,.124),
    arrange("ribbed-candle",[1.60,2.72,.55],[.77,.40],[.02,.06,-.12],.97,.051),
    arrange("earbud-case",[.36,2.98,.53],[.28,.50],[.22,.23,.13],.94,.151),
    arrange("retail-carton",[1.57,4.21,-.56],[.91,-.58],[.02,.11,.22],.84,.018),
    arrange("braided-cable",[.84,2.57,.78],[.48,.58],[.48,.19,-.17],.86,.191),
  ],
};
