'use client';

import React, { Component, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  friendlyMessage: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, friendlyMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let friendly = 'Beklenmeyen bir sorun oluştu. Lütfen sayfayı yenileyip tekrar deneyin.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        if (/permission|insufficient/i.test(parsed.error)) {
          friendly =
            'Bu koleksiyona erişim yetkiniz bulunmuyor. Yalnızca kendi koleksiyonunuzu ve kabul ettiğiniz grup davetlerini görebilirsiniz.';
        } else if (/quota|resource-exhausted/i.test(parsed.error)) {
          friendly = 'Veritabanı kotasına ulaşıldı. Lütfen daha sonra tekrar deneyin.';
        }
      }
    } catch {
      if (error.message && /permission/i.test(error.message)) {
        friendly = 'Erişim izni doğrulanamadı. Lütfen Google hesabınızla yeniden giriş yapın.';
      }
    }

    return { hasError: true, friendlyMessage: friendly };
  }

  componentDidCatch(error: Error) {
    console.error('Uygulama hata yakalayıcısı:', error);
  }

  handleReset = () => {
    this.setState({ hasError: false, friendlyMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#131110] p-6 text-[#f3eee4]">
          <div className="w-full max-w-md border-t border-b border-[#ebe4d6]/16 py-8 text-center">
            <h1 className="font-serif text-3xl font-normal text-[#f5f0e7]">Bir Sorun Oluştu</h1>
            <p className="mt-3 text-sm leading-relaxed text-[#a89f92]">
              {this.state.friendlyMessage}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-6 rounded-[2px] bg-[#f0eae0] px-5 py-2.5 text-xs font-medium text-[#141210] transition-colors hover:bg-[#ffffff]"
            >
              Tekrar Dene
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
