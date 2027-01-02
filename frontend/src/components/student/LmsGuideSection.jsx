import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Panel, Tabs } from '../portal/WorkspaceUI';

const features = [
    ['How do I mark attendance?', 'Select Mark attendance and scan the QR code at the library kiosk. Allow camera and location access when prompted.'],
    ['Where are my payment receipts?', 'Open Fees, find the payment in your history and select the receipt action to download a copy.'],
    ['How can I change my seat?', 'Open My seat to check your current assignment. Review availability before requesting a change.'],
    ['How can I report a problem?', 'Select Contact support to describe the issue. Use Request history to track the response.'],
    ['How do I track study time?', 'Open the planner to set priorities, add tasks and run a Pomodoro session.'],
    ['Where can I study with others?', 'Use Discussions to share notes in the public room or create a group for your study partners.'],
];

const guidelines = [
    ['Quiet spaces', 'Silence your phone. Hold group discussions only in the designated discussion room.'],
    ['Wi-Fi', 'Use library Wi-Fi for education only. Gaming and large downloads are prohibited.'],
    ['Student ID', 'Carry your digital or physical ID for entry and exit scans.'],
    ['Shift timings', 'Stay within your assigned shift. Get approval from the admin for extra hours.'],
    ['Cleanliness', 'Keep your desk clean. Only water is allowed at study desks.'],
    ['Shared resources', 'Handle library equipment with care and report damage to the admin immediately.'],
];

export default function LmsGuideSection() {
    const [tab, setTab] = useState('features');
    return (
        <Panel className="ws-guide" title="Library guide">
            <Tabs label="Library guide" items={[['features', 'Common questions'], ['guidelines', 'Guidelines']]}
                value={tab} onChange={setTab} />
            {(tab === 'features' ? features : guidelines).map(([title, text]) => (
                <details key={title}>
                    <summary>{title}<ChevronDown size={17} /></summary>
                    <p>{text}</p>
                </details>
            ))}
        </Panel>
    );
}
