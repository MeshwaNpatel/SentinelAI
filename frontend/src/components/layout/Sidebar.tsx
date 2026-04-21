export default function Sidebar() {
  return (
    <div className="w-64 border-r min-h-screen p-6 bg-white">
      <p className="font-semibold">Navigation</p>
      <ul className="mt-4 space-y-2">
        <li>Home</li>
        <li>Incidents</li>
        <li>Summaries</li>
        <li>Contacts</li>
      </ul>
    </div>
  );
}