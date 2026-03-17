import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the loading state on initial mount', () => {
  render(<App />);
  // Before the backend responds the app shows a loading indicator
  const loadingEl = screen.getByText(/loading words/i);
  expect(loadingEl).toBeInTheDocument();
});
