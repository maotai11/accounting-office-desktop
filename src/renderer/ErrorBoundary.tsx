import { Button, Result } from 'antd';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  pageName?: string;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', this.props.pageName ?? '', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title={`${this.props.pageName ?? '此頁面'}發生錯誤`}
          subTitle={this.state.errorMessage}
          extra={
            <Button
              type="primary"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            >
              重試
            </Button>
          }
        />
      );
    }

    return this.props.children;
  }
}
