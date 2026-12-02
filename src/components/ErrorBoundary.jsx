import { Component } from 'react';

// Keeps one failing widget (for example a chart library error) from taking
// down the whole dashboard. Renders the fallback instead.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error('[ui] widget failed:', error?.message);
  }

  render() {
    if (this.state.error) return this.props.fallback ?? null;
    return this.props.children;
  }
}
