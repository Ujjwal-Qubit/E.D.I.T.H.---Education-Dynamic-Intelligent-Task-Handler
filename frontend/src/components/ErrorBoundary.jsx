import React from 'react'

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    // You could log to a service here
    // console.error('ErrorBoundary caught', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6">
          <h2 className="text-lg font-bold text-red-400">Something went wrong</h2>
          <pre className="mt-2 text-sm text-white/80 whitespace-pre-wrap">{String(this.state.error)}</pre>
          <p className="mt-3 text-sm text-white/60">Try reloading the page or check the browser console for details.</p>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
