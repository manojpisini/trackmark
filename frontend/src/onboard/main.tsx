import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import { initOnboard } from './runtime';

export const onboardReady = signal(false);

function OnboardApp() {
  useEffect(() => {
    initOnboard();
    onboardReady.value = true;
  }, []);
  return null;
}

const mount = document.getElementById('tm-preact-root');
if (mount) {
  render(<OnboardApp />, mount);
} else {
  initOnboard();
}
