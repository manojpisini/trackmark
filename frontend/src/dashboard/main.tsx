import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import { signal } from '@preact/signals';
import { initDashboard } from './runtime';

export const dashboardReady = signal(false);

function DashboardApp() {
  useEffect(() => {
    initDashboard();
    dashboardReady.value = true;
  }, []);
  return null;
}

const mount = document.getElementById('tm-preact-root');
if (mount) {
  render(<DashboardApp />, mount);
} else {
  initDashboard();
}
