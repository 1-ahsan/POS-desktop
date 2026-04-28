import React from 'react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoBack = () => {
    window.history.back();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#fefefe] dark:bg-[#111113] rounded-lg shadow-lg p-6">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full mb-4">
                <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h1 className="text-2xl font-bold text-[#3a3a3c] dark:text-gray-100 mb-2">
                Oops! Something went wrong
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mb-4">
                We encountered an unexpected error. This might be due to:
              </p>
              <ul className="text-left text-sm text-gray-600 dark:text-gray-400 mb-6 space-y-2">
                <li>• Missing or incomplete data in the database</li>
                <li>• Network connection issues</li>
                <li>• A bug in the application</li>
              </ul>
            </div>

            {this.state.error && (
              <details className="mb-6 p-4 bg-gray-100 dark:bg-gray-700 rounded text-sm">
                <summary className="cursor-pointer font-medium text-[#3a3a3c] dark:text-gray-100 mb-2">
                  Error Details
                </summary>
                <div className="mt-2 text-xs text-gray-700 dark:text-gray-300 overflow-auto">
                  <p className="font-semibold mb-1">Error:</p>
                  <pre className="whitespace-pre-wrap break-all mb-3">{this.state.error.toString()}</pre>
                  {this.state.errorInfo && (
                    <>
                      <p className="font-semibold mb-1">Stack Trace:</p>
                      <pre className="whitespace-pre-wrap break-all text-xs">{this.state.errorInfo.componentStack}</pre>
                    </>
                  )}
                </div>
              </details>
            )}

            <div className="flex gap-3">
              <button
                onClick={this.handleGoBack}
                className="flex-1 px-4 py-2 bg-gray-200 dark:bg-gray-700 text-[#3a3a3c] dark:text-gray-100 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Go Back
              </button>
              <button
                onClick={this.handleReload}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Reload App
              </button>
            </div>

            <div className="mt-4 text-center text-xs text-gray-500 dark:text-gray-400">
              <p>If this problem persists, try:</p>
              <ul className="mt-2 space-y-1">
                <li>• Clearing the application cache</li>
                <li>• Checking the database file exists</li>
                <li>• Restarting the application</li>
              </ul>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
