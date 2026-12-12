import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {initCrazyGamesSDK} from './game/crazygames';
import './index.css';

void initCrazyGamesSDK();

createRoot(document.getElementById('root')!).render(<App />);
