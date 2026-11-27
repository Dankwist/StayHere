import { Component } from "react";
import { Link } from "react-router-dom";

export class PageBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="container page">
        <div className="status-card" role="alert">
          <h1>This page couldn’t open.</h1>
          <Link className="pill" to="/">
            Return to StayHere
          </Link>
        </div>
      </main>
    );
  }
}
