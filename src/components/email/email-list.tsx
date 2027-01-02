import { EmailList as EmailListData, EmailRow } from "@myTypes/email";
import { Empty, Pagination, Skeleton, Tag, Typography } from "antd";
import { Paperclip, Star } from "lucide-react";

const PAGE_SIZE = 25;

type Props = {
  data?: EmailListData;
  loading: boolean;
  /** Shown when the list mixes several accounts. */
  showAccount: boolean;
  canStar: (row: EmailRow) => boolean;
  onOpen: (row: EmailRow) => void;
  onStar: (row: EmailRow) => void;
  onPageChange: (page: number) => void;
};

export default function EmailList({ data, loading, showAccount, canStar, onOpen, onStar, onPageChange }: Props) {
  if (loading) return <Skeleton active paragraph={{ rows: 8 }} className="p-4" />;
  if (!data?.messages.length) return <Empty description="Tidak ada pesan di sini." className="!py-12" />;

  return (
    <>
      <ul className="m-0 list-none p-0">
        {data.messages.map((row) => (
          <li
            key={`${row.draft ? "draft" : "message"}-${row.id}`}
            className={`flex items-start gap-1 border-0 border-b border-solid border-gray-200 px-2 ${row.isRead ? "" : "bg-blue-50/60"}`}
          >
            {!row.draft && (
              <button
                type="button"
                aria-label={row.isStarred ? "Hapus bintang" : "Beri bintang"}
                aria-pressed={row.isStarred}
                disabled={!canStar(row)}
                onClick={() => onStar(row)}
                className="mt-1.5 cursor-pointer border-0 bg-transparent p-1.5 disabled:cursor-default disabled:opacity-40"
              >
                <Star size={16} className={row.isStarred ? "fill-amber-400 text-amber-400" : "text-gray-400"} />
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpen(row)}
              className="grid min-w-0 flex-1 cursor-pointer grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-0 bg-transparent px-1 py-2.5 text-left lg:grid-cols-[12rem_minmax(0,1fr)_auto]"
            >
              <Typography.Text ellipsis strong={!row.isRead}>{row.from}</Typography.Text>
              <Typography.Text type="secondary" className="whitespace-nowrap text-xs lg:order-3">{row.time}</Typography.Text>
              <span className="col-span-2 flex min-w-0 items-center gap-2 lg:order-2 lg:col-span-1">
                <Typography.Text ellipsis strong={!row.isRead} className="min-w-0">{row.subject}</Typography.Text>
                {row.hasAttachment && <Paperclip size={14} aria-label="Ada lampiran" className="shrink-0 text-gray-500" />}
                {showAccount && <Tag className="!m-0 shrink-0">{row.accountEmail}</Tag>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {data.pages > 1 && (
        <Pagination
          align="center"
          size="small"
          current={data.page}
          total={data.total}
          pageSize={PAGE_SIZE}
          showSizeChanger={false}
          onChange={onPageChange}
          className="!py-4"
        />
      )}
    </>
  );
}
