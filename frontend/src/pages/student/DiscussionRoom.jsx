import { Tabs, Empty, Badge } from '../../components/portal/WorkspaceUI';
import { MessageSquare, Plus, Users, UserRound, Settings2 } from 'lucide-react';
import { StudentLoading } from '../../components/portal/StudentLoading';
import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    IoArrowBack, IoSend, IoAttach, IoClose, IoCloudDownload, IoEllipsisVertical, IoTrash, IoEyeOff, IoSkull,
    IoLockClosed, IoBan,
} from 'react-icons/io5';
import Button from '../../components/ui/Button';
import Toast from '../../components/ui/Toast';
import api from '../../utils/api';
import { useSocket } from '../../hooks/useSocket';
import { useAuth } from '../../context/AuthContext';
import GroupCreationModal from '../../components/GroupCreationModal';
import GroupSettingsModal from '../../components/GroupSettingsModal';
import GroupInvitationPopup from '../../components/GroupInvitationPopup';
import DiscussionGuidelinesModal from '../../components/DiscussionGuidelinesModal';
import { BASE_URL } from '../../utils/api';

const DiscussionRoom = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { socket, isConnected } = useSocket(!!user);
    const [showGuidelines, setShowGuidelines] = useState(() => !localStorage.getItem('discussion_guidelines_accepted'));
    const [activeTab, setActiveTab] = useState('public'); // 'public', 'private', 'groups'
    const [rooms, setRooms] = useState([]);
    const [currentRoom, setCurrentRoom] = useState(null);
    const [messages, setMessages] = useState([]);
    const [messageInput, setMessageInput] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [uploadingFile, setUploadingFile] = useState(false);
    const [loading, setLoading] = useState(true);
    const [students, setStudents] = useState([]);
    const [groups, setGroups] = useState([]);
    const [showGroupModal, setShowGroupModal] = useState(false);
    const [groupModalMode, setGroupModalMode] = useState('group'); // 'group' or 'private'
    const [showGroupSettings, setShowGroupSettings] = useState(false);
    const [showPrivateMenu, setShowPrivateMenu] = useState(false);
    const [pendingInvitations, setPendingInvitations] = useState([]);
    const [showInvitationPopup, setShowInvitationPopup] = useState(false);
    const [currentInvitation, setCurrentInvitation] = useState(null);
    const [showMentionDropdown, setShowMentionDropdown] = useState(false);
    const [mentionSearch, setMentionSearch] = useState('');
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
    };
    const [sentInvitations, setSentInvitations] = useState([]);

    useEffect(() => {
        if (showGroupSettings && currentRoom?._id) {
            fetchSentInvitations(currentRoom._id);
        }
    }, [showGroupSettings, currentRoom]);

    const fetchSentInvitations = async (roomId) => {
        try {
            const response = await api.get(`/chat/groups/${roomId}/invitations`);
            if (response.data.success) {
                setSentInvitations(response.data.invitedUserIds);
            }
        } catch (error) {
            console.error('Fetch invitations error:', error);
        }
    };
    const [cursorPosition, setCursorPosition] = useState(0);
    const [highlightedMessageId, setHighlightedMessageId] = useState(null);
    const [replyToMessage, setReplyToMessage] = useState(null);
    const messagesEndRef = useRef(null);
    const fileInputRef = useRef(null);
    const inputRef = useRef(null);
    const messageRefs = useRef({});

    // Auto-scroll to bottom
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        fetchRooms();
        fetchStudents();
        fetchGroups();
        fetchPendingInvitations();
    }, []);

    const fetchGroups = async () => {
        try {
            const response = await api.get('/chat/groups/my-groups');
            if (response.data.success) {
                setGroups(response.data.groups);
            }
        } catch (error) {
            console.error('Error fetching groups:', error);
        }
    };

    const fetchPendingInvitations = async () => {
        try {
            const response = await api.get('/chat/invitations/pending');
            if (response.data.success) {
                setPendingInvitations(response.data.invitations);
                // Show popup for newest invitation if exists
                if (response.data.invitations.length > 0 && !showInvitationPopup) {
                    setCurrentInvitation(response.data.invitations[0]);
                    setShowInvitationPopup(true);
                }
            }
        } catch (error) {
            console.error('Error fetching invitations:', error);
        }
    };

    const fetchStudents = async () => {
        try {
            const response = await api.get('/chat/students');

            if (response.data.success) {
                setStudents(response.data.students);

            } else {

            }
        } catch (error) {
            console.error('Error fetching students:', error);
            console.error('Error response:', error.response?.data);
        }
    };

    // Socket event listeners
    useEffect(() => {
        if (!socket) return;

        const handleNewMessage = (message) => {
            setMessages(prev => {
                if (prev.some(m => m._id === message._id)) return prev;
                return [...prev, message];
            });
            if (message.sender?.role === 'admin') {
                setIsShaking(true);
                setTimeout(() => setIsShaking(false), 500);
            }
        };

        const handleSocketError = (err) => {
            const errorMsg = typeof err === 'string' ? err : err?.message || 'Chat error';
            showToast(errorMsg, 'error');
        };

        socket.on('new-message', handleNewMessage);
        socket.on('error', handleSocketError);

        return () => {
            socket.off('new-message', handleNewMessage);
            socket.off('error', handleSocketError);
            socket.off('user-joined');
            socket.off('user-left');
        };
    }, [socket]);

    // Global Chat State
    const [isGlobalChatEnabled, setIsGlobalChatEnabled] = useState(true);

    // Initial check for global chat status
    useEffect(() => {
        const fetchChatStatus = async () => {
            try {
                const response = await api.get('/chat/settings/chat_enabled');
                if (response.data.success) {
                    setIsGlobalChatEnabled(response.data.value ?? true);
                }
            } catch (error) {
                console.error('Failed to fetch chat status:', error);
                // Default to enabled on error
            }
        };
        fetchChatStatus();
    }, []);

    // Socket listener for global status
    useEffect(() => {
        if (!socket) return;

        socket.on('global-chat-status', ({ enabled }) => {
            setIsGlobalChatEnabled(enabled);
            if (!enabled) {
                showToast('Chat has been disabled by administrator', 'error');
            } else {
                showToast('Chat is back online!', 'success');
            }
        });

        return () => {
            socket.off('global-chat-status');
        };
    }, [socket]);

    // Automatically join room whenever currentRoom changes or socket connects
    useEffect(() => {
        if (!socket || !isConnected || !currentRoom?._id) return;
        joinRoom(currentRoom._id);
    }, [socket, isConnected, currentRoom?._id]);

    // Handle socket reconnect
    useEffect(() => {
        if (!socket) return;
        const handleConnect = () => {
            if (currentRoom?._id) {
                joinRoom(currentRoom._id);
            }
        };
        socket.on('connect', handleConnect);
        return () => {
            socket.off('connect', handleConnect);
        };
    }, [socket, currentRoom?._id]);

    const fetchRooms = async () => {
        try {
            const response = await api.get('/chat/rooms');
            if (response.data.success) {
                setRooms(response.data.rooms);
                // Auto-select public room
                const publicRoom = response.data.rooms.find(r => r.type === 'public');
                if (publicRoom) {
                    loadMessages(publicRoom._id);
                    setCurrentRoom(publicRoom);
                }
            }
        } catch (error) {
            console.error('Error fetching rooms:', error);
        } finally {
            setLoading(false);
        }
    };

    const joinRoom = (roomId) => {
        if (!socket) return;
        socket.emit('join-room', roomId);
    };

    const loadMessages = async (roomId) => {
        try {
            const response = await api.get(`/chat/rooms/${roomId}/messages`);
            if (response.data.success) {
                setMessages(response.data.messages);
            }
        } catch (error) {
            console.error('Error loading messages:', error);
        }
    };

    const handleFileSelect = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Validate file type
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'application/pdf'];
        if (!allowedTypes.includes(file.type)) {
            alert('Only images (JPEG, PNG, GIF) and PDF files are allowed!');
            return;
        }

        // Validate file size (10MB)
        if (file.size > 10 * 1024 * 1024) {
            alert('File size must be less than 10MB!');
            return;
        }

        setSelectedFile(file);
    };

    const uploadFile = async () => {
        if (!selectedFile) return null;

        setUploadingFile(true);
        try {
            const formData = new FormData();
            formData.append('file', selectedFile);

            const response = await api.post('/chat/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            if (response.data.success) {
                return {
                    fileUrl: response.data.fileUrl,
                    fileName: response.data.fileName,
                    fileType: response.data.fileType
                };
            }
        } catch (error) {
            console.error('Upload error:', error);
            alert('Failed to upload file');
            return null;
        } finally {
            setUploadingFile(false);
        }
    };

    const handleInputChange = (e) => {
        const value = e.target.value;
        const cursorPos = e.target.selectionStart;

        // Ensure we don't zoom on iOS (needs 16px font)
        setMessageInput(value);
        setCursorPosition(cursorPos);

        // Detect @ mention
        const textBeforeCursor = value.substring(0, cursorPos);
        const lastAtIndex = textBeforeCursor.lastIndexOf('@');

        if (lastAtIndex !== -1) {
            const textAfterAt = textBeforeCursor.substring(lastAtIndex + 1);
            // Check if there's a space after @ (means mention is complete)
            if (!textAfterAt.includes(' ')) {
                setMentionSearch(textAfterAt.toLowerCase());
                setShowMentionDropdown(true);
            } else {
                setShowMentionDropdown(false);
            }
        } else {
            setShowMentionDropdown(false);
        }
    };

    const handleMentionSelect = (student) => {
        const textBeforeCursor = messageInput.substring(0, cursorPosition);
        const textAfterCursor = messageInput.substring(cursorPosition);
        const lastAtIndex = textBeforeCursor.lastIndexOf('@');

        if (lastAtIndex !== -1) {
            const beforeAt = messageInput.substring(0, lastAtIndex);
            const newValue = beforeAt + `@${student.name} ` + textAfterCursor;
            setMessageInput(newValue);
            setShowMentionDropdown(false);

            // Focus back to input
            setTimeout(() => {
                if (inputRef.current) {
                    const newCursorPos = lastAtIndex + student.name.length + 2; // +2 for @ and space
                    inputRef.current.focus();
                    inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
                }
            }, 0);
        }
    };

    const extractMentions = (text) => {
        const mentionRegex = /@(\w+)/g;
        const matches = text.matchAll(mentionRegex);
        const mentionedIds = [];

        for (const match of matches) {
            const name = match[1];
            const student = students.find(s => s.name.toLowerCase() === name.toLowerCase());
            if (student) {
                mentionedIds.push(student._id);
            }
        }

        return mentionedIds;
    };

    const handleMentionClick = (mentionedName) => {
        // Remove @ symbol
        const name = mentionedName.replace('@', '');

        // Find the most recent message from this person
        const userMessages = messages.filter(msg =>
            msg.sender?.name?.toLowerCase() === name.toLowerCase()
        );

        if (userMessages.length > 0) {
            const lastMessage = userMessages[userMessages.length - 1];
            const messageElement = messageRefs.current[lastMessage._id];

            if (messageElement) {
                // Scroll to message
                messageElement.scrollIntoView({ behavior: 'smooth', block: 'center' });

                // Highlight briefly
                setHighlightedMessageId(lastMessage._id);
                setTimeout(() => setHighlightedMessageId(null), 2000);
            }
        }
    };

    const [isShaking, setIsShaking] = useState(false);

    const handleSwipe = (message, startX, endX) => {
        const swipeDistance = endX - startX;
        // Detect left-to-right swipe (at least 50px)
        if (swipeDistance > 50) {
            // Check for System Admin earthquake effect
            if (message.sender?.role === 'admin') {
                setIsShaking(true);
                setTimeout(() => setIsShaking(false), 500);
                return;
            }

            setReplyToMessage(message);
            // Focus input for immediate reply
            setTimeout(() => inputRef.current?.focus(), 100);
        }
    };

    const sendMessage = async () => {
        if ((!messageInput.trim() && !selectedFile) || !currentRoom) return;

        let fileData = null;
        if (selectedFile) {
            fileData = await uploadFile();
            if (!fileData) return; // Upload failed
        }

        // Extract mentioned user IDs
        const mentions = extractMentions(messageInput);

        const messageData = {
            roomId: currentRoom._id,
            content: messageInput.trim() || (fileData ? `Shared a ${fileData.fileType}` : ''),
            type: fileData ? fileData.fileType : 'text',
            mentions,
            replyTo: replyToMessage?._id || null
        };

        if (fileData) {
            messageData.fileUrl = fileData.fileUrl;
            messageData.fileName = fileData.fileName;
        }

        try {
            if (socket && isConnected) {
                socket.emit('send-message', messageData);
            } else {
                // Fallback to HTTP API if socket is disconnected
                const response = await api.post(`/chat/rooms/${currentRoom._id}/messages`, messageData);
                if (response.data?.success && response.data?.message) {
                    setMessages(prev => {
                        if (prev.some(m => m._id === response.data.message._id)) return prev;
                        return [...prev, response.data.message];
                    });
                }
            }

            setMessageInput('');
            setSelectedFile(null);
            setShowMentionDropdown(false);
            setReplyToMessage(null); // Clear reply
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        } catch (error) {
            console.error('Send message error:', error);
            const errMsg = error.response?.data?.message || 'Failed to send message';
            showToast(errMsg, 'error');
        }
    };

    const handleDownloadImage = async (fileUrl, fileName) => {
        try {
            const response = await fetch(`${BASE_URL}${fileUrl}`);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName || 'image';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Download error:', error);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleCreateGroup = async (groupData) => {
        try {
            if (groupModalMode === 'group') {
                const response = await api.post('/chat/groups/create', groupData);
                if (response.data.success) {
                    setGroups(prev => [response.data.group, ...prev]);
                    setShowGroupModal(false);
                    // Switch to the new group
                    setCurrentRoom(response.data.group);
                    setActiveTab('groups');
                    loadMessages(response.data.group._id);
                    joinRoom(response.data.group._id);
                }
            } else {
                // Private Invite logic
                // groupData in private mode is the studentId string passed from modal
                const response = await api.post('/chat/private/invite', {
                    recipientId: groupData,
                    message: 'I would like to chat with you.'
                });

                if (response.data.success) {
                    // Show success feedback
                    showToast('Invitation sent successfully! Chat will appear once accepted.', 'success');
                    setShowGroupModal(false);
                }
            }
        } catch (error) {
            console.error('Create group/chat error:', error);
            showToast(error.response?.data?.message || 'Failed to create group/chat', 'error');
        }
    };

    const switchToGroup = (group) => {

        setCurrentRoom(group);
        setActiveTab('groups');
        loadMessages(group._id);
        joinRoom(group._id);

    };

    const handleRenameGroup = async (newName) => {
        try {
            const response = await api.patch(`/chat/groups/${currentRoom._id}/rename`, {
                name: newName
            });
            if (response.data.success) {
                setCurrentRoom(response.data.group);
                setGroups(prev => prev.map(g => g._id === response.data.group._id ? response.data.group : g));
            }
        } catch (error) {
            console.error('Rename group error:', error);
            alert(error.response?.data?.message || 'Failed to rename group');
        }
    };

    const handleRemoveMember = async (userId) => {
        try {
            const response = await api.delete(`/chat/groups/${currentRoom._id}/remove/${userId}`);
            if (response.data.success) {
                setCurrentRoom(response.data.group);
                setGroups(prev => prev.map(g => g._id === response.data.group._id ? response.data.group : g));
            }
        } catch (error) {
            console.error('Remove member error:', error);
            showToast(error.response?.data?.message || 'Failed to remove member', 'error');
        }
    };

    const handleDeleteGroup = async () => {
        try {
            const response = await api.delete(`/chat/groups/${currentRoom._id}`);
            if (response.data.success) {
                setGroups(prev => prev.filter(g => g._id !== currentRoom._id));
                setCurrentRoom(null);
                setShowGroupSettings(false);
            }
        } catch (error) {
            console.error('Delete group error:', error);
            showToast(error.response?.data?.message || 'Failed to delete group', 'error');
        }
    };

    const handleLeaveGroup = async () => {
        if (!currentRoom) return;
        if (!window.confirm('Are you sure you want to leave this group?')) return;

        try {
            const response = await api.post(`/chat/groups/${currentRoom._id}/leave`);
            if (response.data.success) {
                setGroups(prev => prev.filter(g => g._id !== currentRoom._id));
                setCurrentRoom(null);
                setShowGroupSettings(false);
            }
        } catch (error) {
            console.error('Leave group error:', error);
            showToast(error.response?.data?.message || 'Failed to leave group', 'error');
        }
    };

    const handleInviteMember = async (userId) => {
        try {
            const response = await api.post(`/chat/groups/${currentRoom._id}/invite`, {
                userId
            });
            if (response.data.success) {
                showToast('Invitation sent successfully!', 'success');
                setSentInvitations(prev => [...prev, userId]);
            }
        } catch (error) {
            console.error('Invite member error:', error);
            showToast(error.response?.data?.message || 'Failed to invite member', 'error');
        }
    };

    const handleAcceptInvitation = async (invitationId) => {
        try {
            const response = await api.post(`/chat/invitations/${invitationId}/accept`);
            if (response.data.success) {
                // Add to appropriate list
                if (response.data.group.type === 'private') {
                    setRooms(prev => [response.data.group, ...prev]);
                } else {
                    setGroups(prev => [response.data.group, ...prev]);
                }
                // Remove from pending
                setPendingInvitations(prev => prev.filter(inv => inv._id !== invitationId));
                // Close popup
                setShowInvitationPopup(false);
                setCurrentInvitation(null);
                // Show success message
                // Show success message
                showToast('Joined group successfully!', 'success');
            }
        } catch (error) {
            console.error('Accept invitation error:', error);
            showToast(error.response?.data?.message || 'Failed to accept invitation', 'error');
        }
    };

    const handleRejectInvitation = async (invitationId) => {
        try {
            const response = await api.post(`/chat/invitations/${invitationId}/reject`);
            if (response.data.success) {
                // Remove from pending
                setPendingInvitations(prev => prev.filter(inv => inv._id !== invitationId));
                // Close popup
                setShowInvitationPopup(false);
                setCurrentInvitation(null);
            }
        } catch (error) {
            console.error('Reject invitation error:', error);
            showToast(error.response?.data?.message || 'Failed to reject invitation', 'error');
        }
    };

    const handleDeleteForMe = async () => {
        if (!currentRoom) return;
        try {
            const response = await api.post(`/chat/rooms/${currentRoom._id}/hide`);
            if (response.data.success) {
                // Remove from local list
                setRooms(prev => prev.filter(r => r._id !== currentRoom._id));
                setCurrentRoom(null);
                showToast('Chat hidden successfully', 'success');
            }
        } catch (error) {
            console.error('Delete for me error:', error);
            showToast('Failed to delete chat', 'error');
        }
    };

    const handleDeleteEveryone = async () => {
        if (!currentRoom) return;
        if (!window.confirm('Are you sure? This will delete the chat history for both users permanently.')) return;

        try {
            const response = await api.delete(`/chat/rooms/${currentRoom._id}`);
            if (response.data.success) {
                setRooms(prev => prev.filter(r => r._id !== currentRoom._id));
                setCurrentRoom(null);
                showToast('Chat deleted for everyone', 'success');
            }
        } catch (error) {
            console.error('Delete everyone error:', error);
            showToast(error.response?.data?.message || 'Failed to delete chat', 'error');
        }
    };

    const getAvailableStudents = () => {
        if (!currentRoom || !students) return [];
        const memberIds = currentRoom.participants?.map(p => p._id) || [];
        return students.filter(s => !memberIds.includes(s._id));
    };

    // Access Control Check
    // If user is inactive, they should see "Pending Allocation" screen in dashboard, 
    // but here we specifically want to block inactive users from chat.
    // However, the issue reported is "active" users seeing this.
    // Ensure we are checking the correct property.
    if (user && user.isActive === false) {
        return (
            <div className="min-h-screen p-4 flex items-center justify-center bg-gray-50">
                <div className="max-w-md w-full text-center p-8 bg-white rounded-2xl border border-gray-200 shadow-xl">
                    <div className="w-20 h-20 bg-red-50 border border-red-200 rounded-full flex items-center justify-center mx-auto mb-6">
                        <IoBan size={40} className="text-red-500" />
                    </div>
                    <h1 className="text-2xl font-bold mb-2 text-gray-900">Chat Access Disabled</h1>
                    <p className="text-gray-500 mb-6">Discussion Room access is reserved for active members only.</p>
                    <Link to="/student">
                        <Button variant="secondary" className="w-full">Back to Dashboard</Button>
                    </Link>
                </div>
            </div>
        );
    }

    // Viewport Management for Mobile "App-Like" Feel
    useEffect(() => {
        const viewportMeta = document.querySelector('meta[name="viewport"]');
        const originalContent = viewportMeta?.getAttribute('content');

        if (viewportMeta) {
            // Force non-scalable viewport
            viewportMeta.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no');
        }

        // Prevent body scroll bounce
        document.body.style.overscrollBehavior = 'none';

        return () => {
            // Cleanup
            if (viewportMeta && originalContent) {
                viewportMeta.setAttribute('content', originalContent);
            }
            document.body.style.overscrollBehavior = '';
        };
    }, []);
    if (loading) return <StudentLoading />;
    return (
        <div className={'al-conversation ws-chat ' + (isShaking ? 'shake-screen' : '')}>
            <div className="ws-row">
                <div className="ws-actions">
                    <h1>Discussions</h1>
                    {isConnected && <Badge tone="good">Live</Badge>}
                </div>
                {pendingInvitations.length > 0 && (
                    <button className="ws-btn" onClick={() => {
                        setCurrentInvitation(pendingInvitations[0]);
                        setShowInvitationPopup(true);
                    }}>
                        Invitations ({pendingInvitations.length})
                    </button>
                )}
            </div>
            {/* Guidelines Modal */}
            <DiscussionGuidelinesModal
                isOpen={showGuidelines}
                onClose={() => {
                    localStorage.setItem('discussion_guidelines_accepted', 'true');
                    setShowGuidelines(false);
                }}
            />

            <div className="ws-panel ws-inbox">
                <Tabs label="Conversation type" value={activeTab}
                    items={[['public', 'Public'], ['groups', 'Groups', groups.length], ['private', 'Private']]}
                    onChange={tab => {
                        if (tab === activeTab) return;
                        setActiveTab(tab);
                        setShowPrivateMenu(false);
                        const room = tab === 'public' ? rooms.find(r => r.type === 'public') : null;
                        setCurrentRoom(room || null);
                        if (room) {
                            loadMessages(room._id);
                            joinRoom(room._id);
                        }
                    }} />
                <div className="ws-chat-columns">
                    {activeTab !== 'public' && (
                        <aside className={'ws-inbox-list' + (currentRoom ? ' has-chat' : '')}>
                            <button className="ws-btn ws-primary" onClick={() => {
                                setGroupModalMode(activeTab === 'groups' ? 'group' : 'private');
                                setShowGroupModal(true);
                            }}>
                                <Plus /> {activeTab === 'groups' ? 'Create group' : 'New private chat'}
                            </button>
                            {activeTab === 'groups' ? (
                                groups.length === 0 ? <Empty icon={Users} title="No groups yet" /> :
                                    groups.map(group => (
                                        <button className="ws-thread" key={group._id} onClick={() => switchToGroup(group)}
                                            aria-pressed={currentRoom?._id === group._id}>
                                            <Users />
                                            <span><strong>{group.name}</strong>
                                                <small>{group.participants?.length || 0} members
                                                    {group.creator?._id === user?.id && ' · Admin'}</small>
                                                {group.description && <small>{group.description}</small>}
                                            </span>
                                        </button>
                                    ))
                            ) : !rooms.some(r => r.type === 'private') ? (
                                <Empty icon={MessageSquare} title="No private chats yet" />
                            ) : (
                                rooms.filter(r => r.type === 'private').map(room => {
                                    const otherUser = room.participants.find(p => p._id !== user.id);
                                    const seat = students?.find(s => s._id === otherUser?._id)?.seatInfo;
                                    return (
                                        <button className="ws-thread" key={room._id} aria-pressed={currentRoom?._id === room._id}
                                            onClick={() => {
                                                if (room.isActive) {
                                                    setCurrentRoom(room);
                                                    loadMessages(room._id);
                                                    joinRoom(room._id);
                                                } else {
                                                    // Check if I have a pending invitation for this room
                                                    const invite = pendingInvitations.find(inv => (inv.group._id || inv.group) === room._id);

                                                    if (invite) {
                                                        // Open invitation popup
                                                        setCurrentInvitation(invite);
                                                        setShowInvitationPopup(true);
                                                    } else {
                                                        showToast('Waiting for the other user to accept your request.', 'info');
                                                    }
                                                }
                                            }} >
                                            {otherUser?.profileImage ? <img alt="" src={otherUser.profileImage.startsWith('http')
                                                ? otherUser.profileImage : BASE_URL + otherUser.profileImage} /> : <UserRound />}
                                            <span><strong>{otherUser?.name || 'Student'}</strong>
                                                <small>{!room.isActive ? 'Request pending' :
                                                    seat ? [seat.number, seat.shift].filter(Boolean).join(' · ') : 'Private chat'}</small>
                                            </span>
                                        </button>
                                    );
                                })
                            )}
                        </aside>
                    )}
                    {activeTab !== 'public' && !currentRoom ? (
                        <div className="ws-select-chat">
                            <Empty icon={MessageSquare} title={activeTab === 'groups' ? 'Select a group' : 'Select a conversation'}>
                                Choose a conversation from the list or start a new one.
                            </Empty>
                        </div>
                    ) : (
                            <div className="ws-chat-window">
                                <div className="ws-chat-head">
                                    <div className="flex items-center gap-3 min-w-0">
                                        {activeTab !== 'public' && (
                                            <button className="ws-btn ws-icon" aria-label="Back to conversations" onClick={() => setCurrentRoom(null)}>
                                                <IoArrowBack size={18} />
                                            </button>
                                        )}
                                        {activeTab === 'public' && <Users size={21} />}
                                        <div className="min-w-0">
                                            <h3 className="font-bold truncate">
                                                {currentRoom?.type === 'group' ? currentRoom.name
                                                    : currentRoom?.type === 'private' ? (currentRoom.participants.find(p => p._id !== user.id)?.name || 'Private Chat')
                                                        : 'Public Study Chat'}
                                            </h3>
                                            <p className="ws-caption">
                                                {currentRoom?.type === 'group' ? `${currentRoom.participants?.length || 0} members`
                                                    : currentRoom?.type === 'private' ? 'Private Conversation'
                                                        : 'Open to library members'}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {currentRoom?.type === 'group' && (
                                            <button className="ws-btn ws-icon" aria-label="Group settings" onClick={() => setShowGroupSettings(true)}>
                                                <Settings2 />
                                            </button>
                                        )}
                                        {currentRoom?.type === 'private' && (
                                            <div className="relative">
                                                <button onClick={() => setShowPrivateMenu(!showPrivateMenu)}
                                                    aria-label="Conversation options" className="ws-btn ws-icon">
                                                    <IoEllipsisVertical size={18} />
                                                </button>
                                                {showPrivateMenu && (
                                                    <div className="absolute top-full right-0 mt-2 w-48 bg-white border border-gray-200 rounded-xl shadow-xl z-50 overflow-hidden">
                                                        <button onClick={handleDeleteForMe} className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-gray-50 transition-colors text-gray-700">
                                                            <IoEyeOff size={15} /> Delete for Me
                                                        </button>
                                                        <button onClick={handleDeleteEveryone} className="w-full flex items-center gap-3 px-4 py-3 text-sm hover:bg-red-50 text-red-500 transition-colors">
                                                            <IoTrash size={15} /> Delete for Everyone
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Messages Area */}
                                <div className="ws-stream" onClick={() => setShowPrivateMenu(false)}>
                                    {messages.length === 0 ? (
                                        <Empty icon={MessageSquare} title="No messages yet">Be the first to start the conversation.</Empty>
                                    ) : (
                                        messages.map((msg) => {
                                            const isOwnMessage = msg.sender?._id === user?.id;

                                            return (
                                                <motion.div
                                                    key={msg._id}
                                                    ref={el => messageRefs.current[msg._id] = el}
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    className={`flex gap-3 ${isOwnMessage ? 'flex-row-reverse' : ''} transition-all duration-300 ${highlightedMessageId === msg._id ? 'bg-yellow-500/10 rounded-lg p-2 -m-2' : ''
                                                        }`}
                                                    onMouseDown={(e) => {
                                                        msg.touchStartX = e.clientX;
                                                    }}
                                                    onMouseUp={(e) => {
                                                        if (msg.touchStartX) {
                                                            handleSwipe(msg, msg.touchStartX, e.clientX);
                                                        }
                                                    }}
                                                    onTouchStart={(e) => {
                                                        msg.touchStartX = e.touches[0].clientX;
                                                    }}
                                                    onTouchEnd={(e) => {
                                                        if (msg.touchStartX) {
                                                            handleSwipe(msg, msg.touchStartX, e.changedTouches[0].clientX);
                                                        }
                                                    }}
                                                >
                                                    {/* Profile Image Placeholder */}
                                                    <div className={`w-10 h-10 rounded-full flex-shrink-0 overflow-hidden border ${msg.sender?.role === 'admin' ? 'border-red-400 bg-red-50 shadow-[0_0_10px_rgba(239,68,68,0.3)]' : 'border-gray-200 bg-gray-100'}`}>
                                                        {msg.sender?.role === 'admin' ? (
                                                            <div className="w-full h-full flex items-center justify-center text-red-500 animate-pulse">
                                                                <IoSkull size={24} />
                                                            </div>
                                                        ) : msg.sender?.profileImage ? (
                                                            <img
                                                                src={msg.sender.profileImage.startsWith('http') ? msg.sender.profileImage : `${BASE_URL}${msg.sender.profileImage}`}
                                                                alt={msg.sender.name}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        ) : (
                                                            <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                                                                {msg.sender?.name?.charAt(0) || '?'}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className={`flex-1 ${isOwnMessage ? 'flex flex-col items-end' : ''}`}>
                                                        <div className={`flex items-center gap-2 mb-1 ${isOwnMessage ? 'flex-row-reverse' : ''}`}>
                                                            <span className="font-semibold text-sm text-gray-900">{msg.sender?.name || 'Unknown'}</span>
                                                            <span className="text-xs text-gray-500">
                                                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                            </span>
                                                        </div>
                                                        <div className={`rounded-2xl px-4 py-2.5 border max-w-[75%] sm:max-w-[65%] ${isOwnMessage
                                                            ? 'bg-[#fff3e8] border-[#ffd1b9] text-[#11131e]'
                                                            : msg.sender?.role === 'admin'
                                                                ? 'bg-gradient-to-br from-red-900/90 to-black border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.3)] text-white'
                                                                : 'bg-white border-[#d9dae0] text-[#11131e] shadow-sm'
                                                            }`}>
                                                            {/* Reply indicator */}
                                                            {msg.replyTo && (
                                                                <div className={`mb-2 pb-2 border-b ${msg.sender?.role === 'admin' ? 'border-red-500/30' : 'border-white/10'}`}>
                                                                    <div className={`text-xs italic border-l-2 pl-2 ${msg.sender?.role === 'admin' ? 'text-red-400 border-red-500' : 'text-gray-400 border-blue-400'}`}>
                                                                        <div className="font-semibold">Reply to: {msg.replyTo.sender?.name || 'Unknown'}</div>
                                                                        <div className="text-gray-500 truncate mt-0.5">{msg.replyTo.content || 'Message'}</div>
                                                                    </div>
                                                                </div>
                                                            )}
                                                            <p className={`whitespace-pre-wrap break-words ${msg.sender?.role === 'admin' ? 'text-red-100 font-bold tracking-wider drop-shadow-md font-mono text-lg uppercase' : 'text-gray-200'}`}>
                                                                {msg.content.split(/(@\w+)/g).map((part, i) =>
                                                                    part.startsWith('@') ? (
                                                                        <span key={i} className={`font-semibold px-1 rounded ${msg.sender?.role === 'admin' ? 'text-white bg-red-600' : 'text-blue-400 bg-blue-500/10'}`}>
                                                                            {part}
                                                                        </span>
                                                                    ) : (
                                                                        <span key={i}>{part}</span>
                                                                    )
                                                                )}
                                                            </p>
                                                            {msg.type === 'image' && msg.fileUrl && (
                                                                <div className="relative mt-2 group inline-block max-w-full">
                                                                    <img
                                                                        src={`${BASE_URL}${msg.fileUrl}`}
                                                                        alt={msg.fileName || 'Image'}
                                                                        className="max-w-full md:max-w-md h-auto rounded-lg border border-white/20"
                                                                    />
                                                                    <button
                                                                        onClick={() => handleDownloadImage(msg.fileUrl, msg.fileName)}
                                                                        className="absolute top-2 right-2 bg-black/70 hover:bg-black/90 text-white p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                                                        title="Download image"
                                                                    >
                                                                        <IoCloudDownload size={20} />
                                                                    </button>
                                                                </div>
                                                            )}
                                                            {msg.type === 'pdf' && msg.fileUrl && (
                                                                <a
                                                                    href={`${BASE_URL}${msg.fileUrl}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="mt-2 flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors"
                                                                >
                                                                    <IoAttach size={16} />
                                                                    {msg.fileName || 'Download PDF'}
                                                                </a>
                                                            )}
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            );
                                        })
                                    )}
                                </div>

                                {/* Input Area */}
                                <div className="px-4 py-3 shrink-0 relative" style={{ background: "#FFFFFF", borderTop: "1.5px solid #d9dae0" }}>
                                    {/* Mention Autocomplete Dropdown */}
                                    <AnimatePresence>
                                        {showMentionDropdown && (
                                            <motion.div
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: 10 }}
                                                className="absolute bottom-full left-4 right-4 mb-2 bg-white border border-gray-200 rounded-xl shadow-xl max-h-48 overflow-y-auto z-50"
                                            >
                                                {(() => {
                                                    // Get unique students from messages (left-side students)
                                                    const activeStudents = messages
                                                        .filter(msg => msg.sender?._id !== user?.id) // Exclude yourself
                                                        .reduce((acc, msg) => {
                                                            if (msg.sender && !acc.find(s => s._id === msg.sender._id)) {
                                                                acc.push({
                                                                    _id: msg.sender._id,
                                                                    name: msg.sender.name,
                                                                    profileImage: msg.sender.profileImage
                                                                });
                                                            }
                                                            return acc;
                                                        }, [])
                                                        .filter(s => s.name.toLowerCase().includes(mentionSearch));

                                                    return activeStudents.length > 0 ? (
                                                        activeStudents.map((student) => {
                                                            const fullStudentInfo = students?.find(s => s._id === student._id);
                                                            const seatDisplay = fullStudentInfo?.seatInfo
                                                                ? `${fullStudentInfo.seatInfo.number} | ${fullStudentInfo.seatInfo.shift}`
                                                                : fullStudentInfo?.studentId ? `ID: ${fullStudentInfo.studentId}` : '';

                                                            return (
                                                                <div
                                                                    key={student._id}
                                                                    onClick={() => handleMentionSelect(student)}
                                                                    className="px-4 py-3 hover:bg-gray-50 cursor-pointer transition-colors flex items-center gap-3 border-b border-gray-100 last:border-0"
                                                                >
                                                                    <div className="w-8 h-8 rounded-full flex-shrink-0 overflow-hidden border border-white/10 bg-gray-700">
                                                                        {student.profileImage ? (
                                                                            <img
                                                                                src={student.profileImage.startsWith('http') ? student.profileImage : `${BASE_URL}${student.profileImage}`}
                                                                                alt={student.name}
                                                                                className="w-full h-full object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="w-full h-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm">
                                                                                {student.name.charAt(0)}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex flex-col">
                                                                        <span className="text-gray-900 font-medium">{student.name}</span>
                                                                        {seatDisplay && (
                                                                            <span className="text-xs text-gray-400">{seatDisplay}</span>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })
                                                    ) : (
                                                        <div className="px-4 py-3 text-gray-400 text-sm">
                                                            No active students to mention
                                                        </div>
                                                    );
                                                })()}
                                            </motion.div>
                                        )}
                                    </AnimatePresence>

                                    {/* Reply Preview */}
                                    {replyToMessage && (
                                        <motion.div
                                            initial={{ opacity: 0, y: -10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="mb-3 bg-blue-50 border border-blue-200 rounded-lg p-3"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex-1 border-l-2 border-blue-400 pl-3">
                                                    <div className="text-xs font-semibold text-blue-400">
                                                        Replying to {replyToMessage.sender?.name}
                                                    </div>
                                                    <div className="text-sm text-gray-600 truncate mt-1">
                                                        {replyToMessage.content}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => setReplyToMessage(null)}
                                                    className="text-gray-400 hover:text-gray-700 transition-colors"
                                                >
                                                    <IoClose size={20} />
                                                </button>
                                            </div>
                                        </motion.div>
                                    )}

                                    {/* File Preview */}
                                    {selectedFile && (
                                        <div className="mb-3 bg-gray-50 border border-gray-200 rounded-lg p-3 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <IoAttach className="text-blue-400" size={20} />
                                                <span className="text-sm text-gray-700">{selectedFile.name}</span>
                                                <span className="text-xs text-gray-500">
                                                    ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => {
                                                    setSelectedFile(null);
                                                    if (fileInputRef.current) fileInputRef.current.value = '';
                                                }}
                                                className="text-red-400 hover:text-red-300 transition-colors"
                                            >
                                                <IoClose size={20} />
                                            </button>
                                        </div>
                                    )}

                                    {/* Chat Disabled Warning */}
                                    {!isGlobalChatEnabled && (
                                        <div className="mb-3 bg-red-50 border border-red-200 rounded-lg p-3 flex items-center gap-3">
                                            <IoBan className="text-red-500" size={20} />
                                            <span className="text-red-600 text-sm font-semibold">
                                                Messaging is disabled by administrator
                                            </span>
                                        </div>
                                    )}

                                    {/* User Blocked Warning */}
                                    {isGlobalChatEnabled && user?.isChatBlocked && (
                                        <div className="mb-3 bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
                                            <IoBan className="text-red-500" size={24} />
                                            <span className="text-red-600 text-sm font-semibold">
                                                You are blocked from this chat due to unacceptable behaviour
                                            </span>
                                        </div>
                                    )}

                                    {/* Room Disabled Warning */}
                                    {isGlobalChatEnabled && !user?.isChatBlocked && currentRoom?.isDisabled && (
                                        <div className="mb-3 bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-3">
                                            <IoBan className="text-amber-500" size={20} />
                                            <span className="text-amber-700 text-sm font-semibold">
                                                This room has been disabled by administrator
                                            </span>
                                        </div>
                                    )}

                                    <div className="ws-compose">
                                        {/* File Input Hidden */}
                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/jpeg,image/jpg,image/png,image/gif,application/pdf"
                                            onChange={handleFileSelect}
                                            className="hidden"
                                            disabled={!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled}
                                        />

                                        <input
                                            type="text"
                                            ref={inputRef}
                                            value={!isGlobalChatEnabled ? "Currently chat is disabled" : (user?.isChatBlocked ? "You are blocked from chat" : (currentRoom?.isDisabled ? "This room is disabled" : messageInput))}
                                            onChange={(!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled) ? undefined : handleInputChange}
                                            onKeyPress={(!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled) ? undefined : handleKeyPress}
                                            placeholder={isGlobalChatEnabled && !user?.isChatBlocked && !currentRoom?.isDisabled ? `Message...` : ""}
                                            className="min-w-0 flex-1 bg-transparent outline-none" aria-label="Message"
                                            readOnly={!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled}
                                        />

                                        <div className="flex items-center gap-1 md:gap-2 shrink-0">
                                            <button
                                                onClick={() => fileInputRef.current?.click()}
                                                disabled={uploadingFile || !isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled}
                                                className="ws-btn ws-icon"
                                                title="Attach file"
                                            >
                                                <IoAttach size={20} className="md:w-6 md:h-6" />
                                            </button>

                                            <button
                                                onClick={(!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled) ? undefined : sendMessage}
                                                disabled={(!messageInput.trim() && !selectedFile) || uploadingFile || !isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled}
                                                className="ws-btn ws-icon ws-accent" aria-label="Send message"
                                            >
                                                {(!isGlobalChatEnabled || user?.isChatBlocked || currentRoom?.isDisabled) ? <IoLockClosed size={18} className="md:w-5 md:h-5" /> : <IoSend size={18} className="md:w-5 md:h-5" />}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                    )}
                </div>
            </div>

            {/* Group Creation Modal */}
            <GroupCreationModal
                isOpen={showGroupModal}
                onClose={() => setShowGroupModal(false)}
                onCreateGroup={handleCreateGroup}
                students={students}
                mode={groupModalMode}
            />
            {/* Group Settings Modal */}
            <GroupSettingsModal
                isOpen={showGroupSettings}
                onClose={() => setShowGroupSettings(false)}
                group={currentRoom}
                currentUserId={user?.id}
                onRemoveMember={handleRemoveMember}
                onInviteMember={handleInviteMember}
                onRenameGroup={handleRenameGroup}
                onDeleteGroup={handleDeleteGroup}
                onLeaveGroup={handleLeaveGroup}
                onGetAvailableStudents={getAvailableStudents}
                allStudents={students}
                currentUser={user}
                sentInvitations={sentInvitations}
            />

            {/* Group Invitation Popup */}
            {showInvitationPopup && currentInvitation && (
                <GroupInvitationPopup
                    invitation={currentInvitation}
                    onAccept={handleAcceptInvitation}
                    onReject={handleRejectInvitation}
                    onClose={() => {
                        setShowInvitationPopup(false);
                        setCurrentInvitation(null);
                    }}
                />
            )}

            {/* Toast */}
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ show: false, message: '', type: 'success' })}
                />
            )}
        </div>
    );
};

export default DiscussionRoom;
