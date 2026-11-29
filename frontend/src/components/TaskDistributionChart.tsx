import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type TaskStatusCount = { status: string; count: number };

export default function TaskDistributionChart({ data }: { data: TaskStatusCount[] }) {
  return <div className="h-56" role="img" aria-label="Bar chart showing task counts by status"><ResponsiveContainer width="100%" height="100%"><BarChart data={data}><XAxis dataKey="status" tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip /><Bar dataKey="count" fill="#6366f1" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>;
}
