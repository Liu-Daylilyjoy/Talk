"use client";

type UsernameFormProps = {
  username: string;
  onUsernameChange: (value: string) => void;
  onSave: () => void;
  disabled?: boolean;
};

export function UsernameForm({
  username,
  onUsernameChange,
  onSave,
  disabled = false,
}: UsernameFormProps) {
  return (
    <div className="card sidebar stack">
      <div>
        <h2 className="section-title">你的名字</h2>
        <p className="helper-text">进入任何房间前都要先设置用户名。用户名会保存在当前浏览器。</p>
      </div>

      <div className="field">
        <label htmlFor="username">用户名</label>
        <input
          id="username"
          className="input"
          maxLength={24}
          placeholder="例如：Joy、北海、CoderCat"
          value={username}
          onChange={(event) => onUsernameChange(event.target.value)}
        />
      </div>

      <div className="actions">
        <button className="button" type="button" onClick={onSave} disabled={disabled}>
          保存用户名
        </button>
      </div>
    </div>
  );
}
