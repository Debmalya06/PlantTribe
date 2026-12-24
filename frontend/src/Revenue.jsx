import {
  BarChart,
  Bar,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
export default function Revenue({ data }) {
  return (
    <ResponsiveContainer width="100%" height={225}>
      <BarChart data={data}>
        <XAxis dataKey="name" />
        <YAxis />
        <Tooltip />
        <Bar dataKey="revenue" fill="#46745B" />
      </BarChart>
    </ResponsiveContainer>
  );
}
