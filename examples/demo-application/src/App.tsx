import React from 'react';
import { useStore } from './store/useStore';
import { WelcomeScreen } from './components/WelcomeScreen';
import { TutorialScreen } from './components/TutorialScreen';
import { CompletionScreen } from './components/CompletionScreen';

const App: React.FC = () => {
  const currentView = useStore((state) => state.currentView);

  return (
    <>
      {currentView === 'welcome' && <WelcomeScreen />}
      {currentView === 'tutorial' && <TutorialScreen />}
      {currentView === 'complete' && <CompletionScreen />}
    </>
  );
};

export default App;
