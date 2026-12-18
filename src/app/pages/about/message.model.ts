export interface MessageItem {
  id: number;
  content: string;
  url: string;
  name: string;
  createDate: string;
  /** 本地提交时间戳（乐观待审核留言用），驱动编辑按钮的 2 分钟窗口 */
  submittedAt?: number;
}
