import { EmailListFilters } from "@myTypes/email";
import { Checkbox, DatePicker, Input } from "antd";
import dayjs from "dayjs";

type Props = { value: EmailListFilters; onChange: (changes: Partial<EmailListFilters>) => void };

const DATE = "YYYY-MM-DD";

export default function EmailFilters({ value, onChange }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-0 border-b border-solid border-gray-200 p-3">
      <Input.Search
        key={`${value.account}-${value.folder}`}
        allowClear
        defaultValue={value.q}
        maxLength={100}
        placeholder="Cari judul, pengirim, penerima"
        onSearch={(q) => onChange({ q: q.trim() })}
        className="w-full sm:!w-72"
      />
      {/* The warehouse searches drafts by subject only. */}
      {value.folder !== "drafts" && (
        <>
          <DatePicker.RangePicker
            allowEmpty={[true, true]}
            format="DD/MM/YYYY"
            placeholder={["Dari", "Sampai"]}
            value={[value.fromDate ? dayjs(value.fromDate) : null, value.toDate ? dayjs(value.toDate) : null]}
            onChange={(range) => onChange({ fromDate: range?.[0]?.format(DATE), toDate: range?.[1]?.format(DATE) })}
            className="w-full sm:!w-64"
          />
          <Checkbox checked={value.unread} onChange={(event) => onChange({ unread: event.target.checked })}>
            Belum dibaca
          </Checkbox>
          <Checkbox checked={value.attach} onChange={(event) => onChange({ attach: event.target.checked })}>
            Ada lampiran
          </Checkbox>
        </>
      )}
    </div>
  );
}
