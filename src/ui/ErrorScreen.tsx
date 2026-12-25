import { Component, type ReactNode } from 'react';
import { loadRawSave } from '../storage';

/** Instead of a blank page, show what broke and let the player keep a copy of their save. */
export class ErrorScreen extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  private async downloadSave() {
    const raw = await loadRawSave().catch(() => null);
    if (!raw) return alert('Không tìm thấy save trong trình duyệt.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = 'aquarium-save-backup.json';
    a.click();
  }

  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    return (
      <div className="error-screen">
        <h1>Game gặp lỗi</h1>
        <p>Save của bạn vẫn còn trong trình duyệt. Thử tải lại trang; nếu vẫn lỗi, tải save về để giữ lại.</p>
        <pre>{e.message}</pre>
        <div className="row">
          <button onClick={() => location.reload()}>Tải lại trang</button>
          <button onClick={() => this.downloadSave()}>Tải save về máy</button>
        </div>
      </div>
    );
  }
}
