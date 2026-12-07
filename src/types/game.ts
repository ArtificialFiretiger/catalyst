export type ElementCategory =
  | 'Primordial'
  | 'Nature'
  | 'Energy'
  | 'Matter'
  | 'Life'
  | 'Cosmos'
  | 'Civilization'
  | 'Tech'
  | 'Myth'
  | 'Concept';

export interface ElementItem {
  id: string;
  name: string;
  emoji: string;
  category: ElementCategory;
  lore: string;
  depth: number;
  parents?: [string, string];
  isFirstDiscovery?: boolean;
  discoveredAt: string;
  discoveredBy?: string;
  imageUrl?: string;
  videoUrl?: string;
}

export interface RecipeRecord {
  key: string;
  ingredientA: string;
  ingredientB: string;
  result: {
    name: string;
    emoji: string;
    category: ElementCategory;
    lore: string;
  };
  discoveredBy: string;
  discoveredAt: string;
  discoveryNumber: number;
}

export interface SavedDiscovery {
  id: string;
  elementName: string;
  emoji: string;
  category: ElementCategory;
  customTitle: string;
  note: string;
  parents?: [string, string];
  crafterName: string;
  isFirstDiscovery: boolean;
  createdAt: string;
  imageUrl?: string;
  videoUrl?: string;
}

export interface CommunityShare {
  id: string;
  elementName: string;
  emoji: string;
  category: ElementCategory;
  title: string;
  note: string;
  parents?: [string, string];
  crafterName: string;
  isFirstDiscovery: boolean;
  stars: number;
  createdAt: string;
  imageUrl?: string;
  videoUrl?: string;
}

export interface CanvasNode {
  instanceId: string;
  elementName: string;
  emoji: string;
  category: ElementCategory;
  x: number;
  y: number;
  isNew?: boolean;
  isFirstDiscovery?: boolean;
  isCombining?: boolean;
}

export interface GlobalDiscoveryNotification {
  id: string;
  elementName: string;
  emoji: string;
  category: ElementCategory;
  parents: [string, string];
  crafterName: string;
  discoveryNumber: number;
  discoveredAt: string;
}

export interface UniverseSummary {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
  elementCount: number;
  recipeCount: number;
  shareCount: number;
  onlineCrafters?: number;
}

export interface LineageNode {
  name: string;
  emoji: string;
  category: ElementCategory;
  isPrimordial: boolean;
  parents?: [LineageNode, LineageNode];
}

export type ServerWsEvent =
  | {
      type: 'init';
      payload: {
        universeId: string;
        universe: UniverseSummary;
        onlineCrafters: number;
        totalGlobalRecipes: number;
        elements: ElementItem[];
        savedDiscoveries: SavedDiscovery[];
        communityShares: CommunityShare[];
        recentGlobalDiscoveries: GlobalDiscoveryNotification[];
        universes: UniverseSummary[];
      };
    }
  | {
      type: 'presence:update';
      payload: {
        universeId: string;
        onlineCrafters: number;
      };
    }
  | {
      type: 'element:discovered';
      payload: {
        universeId: string;
        element: ElementItem;
      };
    }
  | {
      type: 'community:shared';
      payload: {
        universeId: string;
        share: CommunityShare;
      };
    }
  | {
      type: 'community:starred';
      payload: {
        universeId: string;
        id: string;
        stars: number;
      };
    }
  | {
      type: 'discovery:global';
      payload: {
        universeId: string;
        notification: GlobalDiscoveryNotification;
      };
    }
  | {
      type: 'universe:created';
      payload: UniverseSummary;
    }
  | {
      type: 'universe:stats';
      payload: UniverseSummary;
    }
  | {
      type: 'element:updated';
      payload: {
        universeId: string;
        element: ElementItem;
      };
    }
  | {
      type: 'saved:updated';
      payload: {
        universeId: string;
        saved: SavedDiscovery;
      };
    };
