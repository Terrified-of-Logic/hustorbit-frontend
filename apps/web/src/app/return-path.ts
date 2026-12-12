import { useLocation } from 'react-router';

/** Only resume an event opened through the public catalog, never an arbitrary redirect. */
export function useReturnPath(): string {
  const { state } = useLocation();
  const to = state?.returnTo;
  return typeof to === 'string' && to.startsWith('/app/competitions?') ? to : '/app/home';
}
