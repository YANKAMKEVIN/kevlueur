/**
 * Point d'entrée : relie la sauvegarde, les écrans, le rendu et le son.
 */
// Polices embarquées (l'appli Android marche hors ligne).
import '@fontsource/fraunces/300.css';
import '@fontsource/fraunces/400-italic.css';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import './ui/style.css';
import { App } from './app/app';
import { initNatif } from './native/natif';

const app = new App();
initNatif(app);
(window as unknown as { __kevlueur: ReturnType<App['debug']> }).__kevlueur = app.debug();
