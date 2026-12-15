import { loadVault } from './vault';

// The encrypted topics must be known before the app starts; without the parents' code there are none.
loadVault().finally(() => import('./main'));
