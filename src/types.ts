export interface Country {
  id: string;
  name: string;
  leader: string;
  capital: string;
  flagEmoji?: string;
  flagSvg: string;
  color: string;
  path: string; // SVG polygon path data
  cx: number;
  cy: number;
  areaSize: 'small' | 'medium' | 'large';
  population: number; // in millions
  budget: number; // in Millions USD
  food: number;
  energy: number;
  industry: number;
  army: number; // active personnel
  popularity: number; // 0 - 100
  relations: Record<string, number>; // countryId -> relation (-100 to 100)
  isAlliance: boolean;
  isEmbargoed: boolean;
  hasEmbassy: boolean;
  hasNonAggression: boolean;
  atWarWith: string[];
}

export interface Ministry {
  id: string;
  name: string;
  icon: string;
  level: number;
  description: string;
  effect: string;
  cost: number;
}

export interface RandomEvent {
  id: string;
  title: string;
  description: string;
  choices: {
    text: string;
    effect: {
      budget?: number;
      food?: number;
      energy?: number;
      industry?: number;
      army?: number;
      popularity?: number;
      relationChange?: number;
    };
    response: string;
  }[];
}

export interface LogMessage {
  id: string;
  date: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'danger';
}

export interface GameState {
  playerCountryId: string;
  date: {
    month: number;
    year: number;
  };
  orderPoints: number;
  maxOrderPoints: number;
  vipLevel: number;
  vipProgress: number; // 0-100
  countries: Record<string, Country>;
  ministries: Record<string, Ministry>;
  logs: LogMessage[];
  activeScreen: 'map' | 'ministries' | 'diplomacy' | 'army' | 'budget' | 'stats' | 'events' | 'menu';
  selectedCountryId: string | null;
  pendingEvent: RandomEvent | null;
  monthReport: {
    income: number;
    expenses: number;
    foodChange: number;
    energyChange: number;
    industryChange: number;
    armyChange: number;
    popularityChange: number;
  } | null;
  showMonthlyReportModal: boolean;
  gameOver: {
    isOver: boolean;
    reason: string;
    victory: boolean;
  } | null;
}
