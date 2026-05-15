import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    SafeAreaView,
    TouchableOpacity,
    Image,
    ScrollView,
    ActivityIndicator,
    Animated,
    RefreshControl,
    FlatList,
    Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import api from '../src/api';

export default function SchoolInfo({ route, navigation }) {
    const { school } = route.params || {};

    const [activeTab, setActiveTab] = useState('all'); // all | unread | read
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [logoLoading, setLogoLoading] = useState(false);
    const [expandedId, setExpandedId] = useState(null);
    const [actionLoadingId, setActionLoadingId] = useState(null);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(24)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 500,
                useNativeDriver: true,
            }),
            Animated.timing(slideAnim, {
                toValue: 0,
                duration: 500,
                useNativeDriver: true,
            }),
        ]).start();
    }, [fadeAnim, slideAnim]);

    const getImageUrl = (imagePath) => {
        if (!imagePath) return null;
        if (imagePath.startsWith('http')) return imagePath;

        const baseURL = api?.defaults?.baseURL || '';
        const cleanBase = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
        const cleanPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        return `${cleanBase}${cleanPath}`;
    };

    const logoUrl = school?.logo ? getImageUrl(school.logo) : null;

    const normalizeNotifications = (data) => {
        if (Array.isArray(data)) return data;
        if (data?.results && Array.isArray(data.results)) return data.results;
        return [];
    };

    const fetchNotifications = useCallback(async () => {
        try {
            const res = await api.get('/main/notifications/');
            const items = normalizeNotifications(res.data);
            setNotifications(items);
        } catch (error) {
            console.log('Failed to load notifications:', error?.response?.data || error.message);
            setNotifications([]);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchNotifications();
    }, [fetchNotifications]);

    const markAsRead = useCallback(async (id) => {
        const item = notifications.find((n) => n.id === id);
        if (!item || item.is_read) return;

        setActionLoadingId(id);
        try {
            await api.patch(`/main/notifications/${id}/`, { is_read: true });

            setNotifications((prev) =>
                prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
            );
        } catch (error) {
            console.log('Failed to mark as read:', error?.response?.data || error.message);
        } finally {
            setActionLoadingId(null);
        }
    }, [notifications]);

    const openNotification = useCallback(async (item) => {
        setExpandedId((current) => (current === item.id ? null : item.id));

        if (!item.is_read) {
            await markAsRead(item.id);
        }
    }, [markAsRead]);

    const stats = useMemo(() => {
        const unread = notifications.filter((n) => !n.is_read).length;
        const read = notifications.filter((n) => n.is_read).length;
        return { total: notifications.length, unread, read };
    }, [notifications]);

    const filteredNotifications = useMemo(() => {
        if (activeTab === 'unread') return notifications.filter((n) => !n.is_read);
        if (activeTab === 'read') return notifications.filter((n) => n.is_read);
        return notifications;
    }, [notifications, activeTab]);

    const formatDate = (value) => {
        if (!value) return '';
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return '';

        return new Intl.DateTimeFormat('en', {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(date);
    };

    const renderNotificationItem = ({ item }) => {
        const expanded = expandedId === item.id;
        const unread = !item.is_read;

        return (
            <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => openNotification(item)}
                style={[
                    styles.notificationCard,
                    unread && styles.notificationCardUnread,
                ]}
            >
                <View style={styles.notificationTopRow}>
                    <View style={styles.notificationIconWrap}>
                        <Ionicons
                            name={unread ? 'mail-unread-outline' : 'mail-open-outline'}
                            size={20}
                            color="#ffffff"
                        />
                    </View>

                    <View style={styles.notificationHeaderText}>
                        <Text style={styles.notificationTitle} numberOfLines={2}>
                            {item.title || 'Notification'}
                        </Text>
                        <Text style={styles.notificationDate}>
                            {formatDate(item.created_at)}
                        </Text>
                    </View>

                    <View style={styles.statusWrap}>
                        <View
                            style={[
                                styles.statusDot,
                                unread ? styles.statusDotUnread : styles.statusDotRead,
                            ]}
                        />
                        <Text style={styles.statusText}>
                            {unread ? 'Unread' : 'Read'}
                        </Text>
                    </View>
                </View>

                <Text
                    style={styles.notificationMessage}
                    numberOfLines={expanded ? undefined : 3}
                >
                    {item.message || ''}
                </Text>

                <View style={styles.notificationActions}>
                    <View style={styles.metaPill}>
                        <Ionicons name="school-outline" size={14} color="#dbeafe" />
                        <Text style={styles.metaPillText}>
                            {school?.name || 'School'}
                        </Text>
                    </View>

                    <View style={styles.metaPill}>
                        <Ionicons name="checkmark-done-outline" size={14} color="#dbeafe" />
                        <Text style={styles.metaPillText}>
                            {expanded ? 'Hide' : 'View'}
                        </Text>
                    </View>
                </View>

                {actionLoadingId === item.id && (
                    <View style={styles.inlineLoader}>
                        <ActivityIndicator size="small" color="#ffffff" />
                        <Text style={styles.inlineLoaderText}>Updating...</Text>
                    </View>
                )}
            </TouchableOpacity>
        );
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#0f172a', '#1e293b', '#312e81']}
                style={StyleSheet.absoluteFill}
            />

            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color="white" />
                </TouchableOpacity>

                <View style={{ flex: 1, alignItems: 'center' }}>
                    <Text style={styles.headerTitle}>School Notifications</Text>
                    <Text style={styles.headerSubtitle}>
                        {school?.name || 'School Information'}
                    </Text>
                </View>

                <View style={{ width: 36 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
                }
                showsVerticalScrollIndicator={false}
            >
                <Animated.View
                    style={{
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }],
                    }}
                >
                    <View style={styles.heroCard}>
                        <View style={styles.heroTopRow}>
                            {logoUrl ? (
                                <View style={styles.logoWrap}>
                                    <Image
                                        source={{ uri: logoUrl }}
                                        style={styles.logo}
                                        onLoadStart={() => setLogoLoading(true)}
                                        onLoadEnd={() => setLogoLoading(false)}
                                        onError={() => setLogoLoading(false)}
                                    />
                                    {logoLoading && (
                                        <View style={styles.logoLoader}>
                                            <ActivityIndicator size="small" color="#fff" />
                                        </View>
                                    )}
                                </View>
                            ) : (
                                <View style={styles.iconWrap}>
                                    <Ionicons name="school" size={34} color="white" />
                                </View>
                            )}

                            <View style={styles.heroTextWrap}>
                                <Text style={styles.schoolName} numberOfLines={2}>
                                    {school?.name || 'No School Selected'}
                                </Text>
                                <Text style={styles.schoolTag}>
                                    Notifications for parents & students
                                </Text>
                            </View>
                        </View>

                        <View style={styles.heroStatsRow}>
                            <StatPill label="All" value={stats.total} />
                            <StatPill label="Unread" value={stats.unread} />
                            <StatPill label="Read" value={stats.read} />
                        </View>

                        <View style={styles.details}>
                            {school?.address_line ? (
                                <DetailRow
                                    icon="location-outline"
                                    label="Address"
                                    value={`${school.address_line}${school.city ? `, ${school.city}` : ''}${school.state ? `, ${school.state}` : ''}`}
                                />
                            ) : null}

                            {school?.contact_number ? (
                                <DetailRow
                                    icon="call-outline"
                                    label="Phone"
                                    value={school.contact_number}
                                />
                            ) : null}

                            {school?.email ? (
                                <DetailRow
                                    icon="mail-outline"
                                    label="Email"
                                    value={school.email}
                                />
                            ) : null}
                        </View>
                    </View>

                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Notifications</Text>
                        <Text style={styles.sectionCount}>
                            {filteredNotifications.length} item{filteredNotifications.length === 1 ? '' : 's'}
                        </Text>
                    </View>

                    <View style={styles.tabs}>
                        <TabButton
                            label={`All (${stats.total})`}
                            active={activeTab === 'all'}
                            onPress={() => setActiveTab('all')}
                        />
                        <TabButton
                            label={`Unread (${stats.unread})`}
                            active={activeTab === 'unread'}
                            onPress={() => setActiveTab('unread')}
                        />
                        <TabButton
                            label={`Read (${stats.read})`}
                            active={activeTab === 'read'}
                            onPress={() => setActiveTab('read')}
                        />
                    </View>

                    {loading ? (
                        <View style={styles.loaderWrap}>
                            <ActivityIndicator size="large" color="#ffffff" />
                            <Text style={styles.loaderText}>Loading notifications...</Text>
                        </View>
                    ) : filteredNotifications.length > 0 ? (
                        <FlatList
                            data={filteredNotifications}
                            keyExtractor={(item) => String(item.id)}
                            renderItem={renderNotificationItem}
                            scrollEnabled={false}
                            contentContainerStyle={styles.listContent}
                        />
                    ) : (
                        <View style={styles.empty}>
                            <Ionicons
                                name={activeTab === 'read' ? 'mail-open-outline' : 'notifications-off-outline'}
                                size={56}
                                color="rgba(255,255,255,0.7)"
                            />
                            <Text style={styles.emptyTitle}>
                                {activeTab === 'unread'
                                    ? 'No unread notifications'
                                    : activeTab === 'read'
                                        ? 'No read notifications'
                                        : 'No notifications yet'}
                            </Text>
                            <Text style={styles.emptyText}>
                                Notifications will appear here.
                            </Text>
                        </View>
                    )}

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>Powered by BinaryLenz</Text>
                    </View>
                </Animated.View>
            </ScrollView>
        </SafeAreaView>
    );
}

const StatPill = ({ label, value }) => (
    <View style={styles.statPill}>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statLabel}>{label}</Text>
    </View>
);

const DetailRow = ({ icon, label, value }) => (
    <View style={styles.detailRow}>
        <View style={styles.detailIconWrap}>
            <Ionicons name={icon} size={18} color="#93c5fd" />
        </View>
        <View style={styles.detailTextWrap}>
            <Text style={styles.detailLabel}>{label}</Text>
            <Text style={styles.detailValue}>{value}</Text>
        </View>
    </View>
);

const TabButton = ({ label, active, onPress }) => (
    <TouchableOpacity
        activeOpacity={0.85}
        onPress={onPress}
        style={[styles.tabBtn, active ? styles.tabBtnActive : styles.tabBtnInactive]}
    >
        <Text style={[styles.tabBtnText, active ? styles.tabBtnTextActive : styles.tabBtnTextInactive]}>
            {label}
        </Text>
    </TouchableOpacity>
);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0f172a',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingTop: Platform.OS === 'android' ? 18 : 8,
        paddingBottom: 14,
        marginTop: 40,
    },
    backBtn: {
        padding: 6,
        width: 36,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '800',
        textAlign: 'center',
    },
    headerSubtitle: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 12,
        marginTop: 2,
        textAlign: 'center',
    },
    content: {
        paddingHorizontal: 16,
        paddingBottom: 36,
    },
    heroCard: {
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
        borderRadius: 24,
        padding: 18,
        marginBottom: 18,
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 4,
    },
    heroTopRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logoWrap: {
        width: 68,
        height: 68,
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: 'rgba(255,255,255,0.12)',
        marginRight: 14,
    },
    logo: {
        width: '100%',
        height: '100%',
    },
    logoLoader: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.25)',
    },
    iconWrap: {
        width: 68,
        height: 68,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#2563eb',
        marginRight: 14,
    },
    heroTextWrap: {
        flex: 1,
    },
    schoolName: {
        color: 'white',
        fontSize: 22,
        fontWeight: '800',
        lineHeight: 28,
    },
    schoolTag: {
        color: 'rgba(255,255,255,0.72)',
        marginTop: 4,
        fontSize: 13,
    },
    heroStatsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 16,
    },
    statPill: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderRadius: 16,
        paddingVertical: 12,
        alignItems: 'center',
        marginHorizontal: 4,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.08)',
    },
    statValue: {
        color: 'white',
        fontSize: 18,
        fontWeight: '800',
    },
    statLabel: {
        color: 'rgba(255,255,255,0.7)',
        fontSize: 11,
        marginTop: 2,
    },
    details: {
        marginTop: 16,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginTop: 12,
    },
    detailIconWrap: {
        width: 28,
        height: 28,
        borderRadius: 9,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.08)',
        marginRight: 10,
        marginTop: 1,
    },
    detailTextWrap: {
        flex: 1,
    },
    detailLabel: {
        color: 'rgba(255,255,255,0.55)',
        fontSize: 12,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    detailValue: {
        color: 'white',
        fontSize: 15,
        fontWeight: '500',
        marginTop: 2,
        lineHeight: 22,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 10,
        paddingHorizontal: 2,
    },
    sectionTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '800',
    },
    sectionCount: {
        color: 'rgba(255,255,255,0.65)',
        fontSize: 12,
    },
    tabs: {
        flexDirection: 'row',
        marginBottom: 14,
    },
    tabBtn: {
        flex: 1,
        borderRadius: 16,
        paddingVertical: 12,
        alignItems: 'center',
        marginRight: 8,
        borderWidth: 1,
    },
    tabBtnActive: {
        backgroundColor: 'rgba(255,255,255,0.95)',
        borderColor: 'rgba(255,255,255,0.95)',
    },
    tabBtnInactive: {
        backgroundColor: 'rgba(255,255,255,0.06)',
        borderColor: 'rgba(255,255,255,0.10)',
    },
    tabBtnText: {
        fontSize: 12,
        fontWeight: '800',
    },
    tabBtnTextActive: {
        color: '#0f172a',
    },
    tabBtnTextInactive: {
        color: 'white',
    },
    loaderWrap: {
        minHeight: 200,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 20,
    },
    loaderText: {
        color: 'rgba(255,255,255,0.75)',
        marginTop: 12,
        fontSize: 14,
    },
    listContent: {
        paddingBottom: 8,
    },
    notificationCard: {
        backgroundColor: 'rgba(255,255,255,0.08)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.10)',
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
    },
    notificationCardUnread: {
        borderColor: 'rgba(96,165,250,0.55)',
        backgroundColor: 'rgba(59,130,246,0.14)',
    },
    notificationTopRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    notificationIconWrap: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#2563eb',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    notificationHeaderText: {
        flex: 1,
        paddingRight: 8,
    },
    notificationTitle: {
        color: 'white',
        fontSize: 16,
        fontWeight: '800',
        lineHeight: 22,
    },
    notificationDate: {
        color: 'rgba(255,255,255,0.65)',
        fontSize: 12,
        marginTop: 4,
    },
    statusWrap: {
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 52,
    },
    statusDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginBottom: 6,
    },
    statusDotUnread: {
        backgroundColor: '#60a5fa',
    },
    statusDotRead: {
        backgroundColor: '#22c55e',
    },
    statusText: {
        color: 'rgba(255,255,255,0.8)',
        fontSize: 11,
        fontWeight: '700',
    },
    notificationMessage: {
        color: 'rgba(255,255,255,0.92)',
        fontSize: 14,
        lineHeight: 21,
        marginTop: 12,
    },
    notificationActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginTop: 14,
    },
    metaPill: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 6,
        backgroundColor: 'rgba(255,255,255,0.08)',
        marginRight: 8,
        marginBottom: 8,
    },
    metaPillText: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 6,
    },
    inlineLoader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 10,
    },
    inlineLoaderText: {
        color: 'rgba(255,255,255,0.8)',
        marginLeft: 8,
        fontSize: 12,
    },
    empty: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 220,
        paddingHorizontal: 24,
    },
    emptyTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '800',
        marginTop: 14,
        textAlign: 'center',
    },
    emptyText: {
        color: 'rgba(255,255,255,0.72)',
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
        lineHeight: 20,
    },
    footer: {
        marginTop: 24,
        alignItems: 'center',
        paddingBottom: 8,
    },
    footerText: {
        color: 'rgba(255,255,255,0.65)',
        fontSize: 13,
        fontWeight: '700',
    },
});