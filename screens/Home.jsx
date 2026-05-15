import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Dimensions,
    RefreshControl,
    Alert,
    SafeAreaView,
    Image,
    ActivityIndicator,
    LayoutAnimation,
    Platform,
    UIManager,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/api';
import { ACCESS_TOKEN } from '../src/constant';

const { height } = Dimensions.get('window');

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function Home({ navigation }) {
    const [student, setStudent] = useState(null);
    const [fees, setFees] = useState([]);
    const [school, setSchool] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [feeDetailsOpen, setFeeDetailsOpen] = useState(false);
    const [logoLoading, setLogoLoading] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideUpAnim = useRef(new Animated.Value(30)).current;
    const scaleAnim = useRef(new Animated.Value(0.95)).current;

    useEffect(() => {
        loadStudentData();
        startAnimations();
    }, []);

    const startAnimations = () => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 800,
                useNativeDriver: true,
            }),
            Animated.timing(slideUpAnim, {
                toValue: 0,
                duration: 800,
                useNativeDriver: true,
            }),
            Animated.timing(scaleAnim, {
                toValue: 1,
                duration: 600,
                useNativeDriver: true,
            }),
        ]).start();
    };

    const toggleFeeDetails = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setFeeDetailsOpen((prev) => !prev);
    };

    const loadStudentData = async () => {
        try {
            const token = await AsyncStorage.getItem(ACCESS_TOKEN);
            if (!token) {
                navigation.replace('Login');
                return;
            }

            const studentResponse = await api.get('main/students/me/');
            const studentData = studentResponse.data;

            setStudent(studentData);
            setFees(Array.isArray(studentData.student_fees) ? studentData.student_fees : []);

            if (studentData.school) {
                setSchool(studentData.school);
            } else {
                setSchool(null);
            }
        } catch (error) {
            console.error('Error loading data:', error);
            Alert.alert('Error', 'Failed to load student data');
            setFees([]);
            setSchool(null);
        } finally {
            setLoading(false);
        }
    };

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await loadStudentData();
        setRefreshing(false);
    }, []);

    const handleLogout = async () => {
        Alert.alert('Logout', 'Are you sure you want to logout?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Logout',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await AsyncStorage.removeItem(ACCESS_TOKEN);
                        navigation.replace('Login');
                    } catch (error) {
                        console.error('Logout error:', error);
                    }
                },
            },
        ]);
    };

    const safeNumber = (value) => Number.parseFloat(value || 0) || 0;

    const formatCurrency = (amount) => {
        const value = safeNumber(amount);
        return new Intl.NumberFormat('en-GH', {
            style: 'currency',
            currency: 'GHS',
        }).format(value);
    };

    const calculateFeeSummary = () => {
        if (student && student.total_due !== undefined) {
            return {
                totalDue: safeNumber(student.total_due),
                totalPaid: safeNumber(student.total_paid),
                totalBalance: safeNumber(student.total_balance),
            };
        }

        if (!fees || fees.length === 0) {
            return { totalDue: 0, totalPaid: 0, totalBalance: 0 };
        }

        const totalDue = fees.reduce((sum, fee) => sum + safeNumber(fee.amount_due), 0);
        const totalPaid = fees.reduce((sum, fee) => sum + safeNumber(fee.amount_paid), 0);
        const totalBalance = fees.reduce((sum, fee) => sum + safeNumber(fee.balance), 0);

        return { totalDue, totalPaid, totalBalance };
    };

    const getImageUrl = (imagePath) => {
        if (!imagePath) return null;
        if (imagePath.startsWith('http')) return imagePath;

        const baseURL = api.defaults.baseURL || 'https://your-api-domain.com/';
        const cleanBase = baseURL.endsWith('/') ? baseURL.slice(0, -1) : baseURL;
        const cleanPath = imagePath.startsWith('/') ? imagePath : `/${imagePath}`;
        return `${cleanBase}${cleanPath}`;
    };

    const getGroupedFees = () => {
        if (!Array.isArray(fees) || fees.length === 0) return [];

        const groups = {};

        fees.forEach((fee) => {
            const academicYear = fee.academic_year || 'Unknown Year';
            const term = fee.term || 'Unknown Term';
            const key = `${academicYear} - ${term}`;

            if (!groups[key]) {
                groups[key] = {
                    title: key,
                    academicYear,
                    term,
                    paid: [],
                    unpaid: [],
                };
            }

            if (safeNumber(fee.balance) <= 0) {
                groups[key].paid.push(fee);
            } else {
                groups[key].unpaid.push(fee);
            }
        });

        return Object.values(groups).sort((a, b) => {
            if (a.academicYear !== b.academicYear) {
                return b.academicYear.localeCompare(a.academicYear);
            }
            return b.term.localeCompare(a.term);
        });
    };

    const groupedFees = useMemo(() => getGroupedFees(), [fees]);
    const feeSummary = useMemo(() => calculateFeeSummary(), [student, fees]);

    const feeStatusCount = useMemo(
        () => ({
            paid: (fees?.filter((f) => safeNumber(f.balance) <= 0) || []).length,
            pending: (fees?.filter((f) => safeNumber(f.balance) > 0) || []).length,
        }),
        [fees]
    );

    const FeeCard = ({ fee, compact = false }) => (
        <View style={[styles.feeCard, compact && styles.feeCardCompact]}>
            <View style={styles.feeHeader}>
                <View style={styles.feeTitleContainer}>
                    <Text style={styles.feeName} numberOfLines={0}>
                        {fee.fee_item?.name || 'Fee Item'}
                    </Text>
                    <Text style={styles.feeTermInfo}>
                        {fee.academic_year} • {fee.term}
                    </Text>
                </View>

                <View
                    style={[
                        styles.statusBadge,
                        { backgroundColor: safeNumber(fee.balance) <= 0 ? '#4CAF50' : '#FF6B6B' },
                    ]}
                >
                    <Text style={styles.statusText}>
                        {safeNumber(fee.balance) <= 0 ? 'Paid' : 'Pending'}
                    </Text>
                </View>
            </View>

            <View style={styles.feeAmounts}>
                <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Due:</Text>
                    <Text style={styles.amountValue}>{formatCurrency(fee.amount_due)}</Text>
                </View>
                <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Paid:</Text>
                    <Text style={[styles.amountValue, styles.paidAmount]}>
                        {formatCurrency(fee.amount_paid)}
                    </Text>
                </View>
                <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Balance:</Text>
                    <Text
                        style={[
                            styles.amountValue,
                            { color: safeNumber(fee.balance) <= 0 ? '#4CAF50' : '#FF6B6B' },
                        ]}
                    >
                        {formatCurrency(fee.balance)}
                    </Text>
                </View>
            </View>
        </View>
    );

    const QuickAction = ({ icon, name, color, onPress }) => (
        <TouchableOpacity style={styles.quickAction} onPress={onPress} activeOpacity={0.85}>
            <LinearGradient colors={[color, `${color}80`]} style={styles.actionGradient}>
                <Ionicons name={icon} size={24} color="white" />
            </LinearGradient>
            <Text style={styles.actionText}>{name}</Text>
        </TouchableOpacity>
    );

    const navigateToSchoolInfo = () => {
        navigation.navigate('SchoolInfo', { school });
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <LinearGradient colors={['#667eea', '#764ba2']} style={StyleSheet.absoluteFill} />
                <Animated.View style={[styles.loadingContent, { opacity: fadeAnim }]}>
                    <Ionicons name="school" size={64} color="white" />
                    <Text style={styles.loadingText}>Loading Dashboard...</Text>
                </Animated.View>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#667eea', '#764ba2', '#f093fb']}
                style={StyleSheet.absoluteFill}
            />

            <ScrollView
                style={styles.scrollView}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollViewContent}
                keyboardShouldPersistTaps="handled"
            >
                <Animated.View
                    style={[
                        styles.header,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }, { scale: scaleAnim }],
                        },
                    ]}
                >
                    <BlurView intensity={80} tint="dark" style={styles.blurHeader}>
                        <View style={styles.headerContent}>
                            <View style={styles.welcomeSection}>
                                <Text style={styles.greeting}>Welcome,</Text>
                                <Text style={styles.studentName}>
                                    {student?.first_name} {student?.last_name}
                                </Text>
                                <Text style={styles.studentInfo}>
                                    {student?.school_class?.name || 'No Class'} • {student?.student_id}
                                </Text>
                                {student?.parent_name && (
                                    <Text style={styles.parentInfo}>Parent: {student.parent_name}</Text>
                                )}
                            </View>

                            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                                <Ionicons name="log-out-outline" size={24} color="white" />
                            </TouchableOpacity>
                        </View>
                    </BlurView>
                </Animated.View>

                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }],
                        },
                    ]}
                >
                    <Text style={styles.sectionTitle}>Quick Actions</Text>
                    <View style={styles.quickActions}>
                        <QuickAction
                            icon="card-outline"
                            name="Pay Fees"
                            color="#4CAF50"
                            onPress={() => navigation.navigate('Payment')}
                        />
                        <QuickAction
                            icon="document-text-outline"
                            name="Receipts"
                            color="#2196F3"
                            onPress={() => navigation.navigate('Receipts')}
                        />
                        <QuickAction
                            icon="school-outline"
                            name="School Info"
                            color="#FF9800"
                            onPress={navigateToSchoolInfo}
                        />
                        <QuickAction
                            icon="person-outline"
                            name="Profile"
                            color="#9C27B0"
                            onPress={() => navigation.navigate('Profile')}
                        />
                    </View>
                </Animated.View>

                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }],
                        },
                    ]}
                >
                    <Text style={styles.sectionTitle}>Fee Summary</Text>
                    <BlurView intensity={60} tint="dark" style={styles.summaryCard}>
                        <View style={styles.summaryRow}>
                            <View style={styles.summaryItem}>
                                <Text style={styles.summaryLabel}>Total Due</Text>
                                <Text style={styles.summaryValue}>{formatCurrency(feeSummary.totalDue)}</Text>
                            </View>
                            <View style={styles.summaryItem}>
                                <Text style={styles.summaryLabel}>Total Paid</Text>
                                <Text style={[styles.summaryValue, styles.paidSummary]}>
                                    {formatCurrency(feeSummary.totalPaid)}
                                </Text>
                            </View>
                            <View style={styles.summaryItem}>
                                <Text style={styles.summaryLabel}>Balance</Text>
                                <Text
                                    style={[
                                        styles.summaryValue,
                                        { color: feeSummary.totalBalance <= 0 ? '#4CAF50' : '#FF6B6B' },
                                    ]}
                                >
                                    {formatCurrency(feeSummary.totalBalance)}
                                </Text>
                            </View>
                        </View>
                    </BlurView>
                </Animated.View>

                <Animated.View
                    style={[
                        styles.section,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }],
                        },
                    ]}
                >
                    <View style={styles.feeDetailsHeader}>
                        <Text style={styles.sectionTitle}>Fee Details</Text>
                        <TouchableOpacity onPress={toggleFeeDetails} style={styles.viewAllButton}>
                            <Text style={styles.viewAllText}>{feeDetailsOpen ? 'Hide' : 'Show'}</Text>
                            <Ionicons
                                name={feeDetailsOpen ? 'chevron-up' : 'chevron-down'}
                                size={16}
                                color="#667eea"
                            />
                        </TouchableOpacity>
                    </View>

                    <BlurView intensity={60} tint="dark" style={styles.feePreviewCard}>
                        <View style={styles.feePreviewRow}>
                            <View style={styles.feePreviewItem}>
                                <Text style={styles.feePreviewLabel}>Total Items</Text>
                                <Text style={styles.feePreviewValue}>{fees?.length || 0}</Text>
                            </View>

                            <View style={styles.feePreviewDivider} />

                            <View style={styles.feePreviewItem}>
                                <Text style={styles.feePreviewLabel}>Pending</Text>
                                <Text style={[styles.feePreviewValue, { color: '#FF6B6B' }]}>
                                    {feeStatusCount.pending}
                                </Text>
                            </View>

                            <View style={styles.feePreviewDivider} />

                            <View style={styles.feePreviewItem}>
                                <Text style={styles.feePreviewLabel}>Paid</Text>
                                <Text style={[styles.feePreviewValue, { color: '#4CAF50' }]}>
                                    {feeStatusCount.paid}
                                </Text>
                            </View>
                        </View>

                        <Text style={styles.feePreviewHint}>
                            Tap "Show" to expand the full fee breakdown by term and academic year
                        </Text>
                    </BlurView>

                    {feeDetailsOpen && (
                        <View style={styles.feeDropdown}>
                            {groupedFees.length === 0 ? (
                                <View style={styles.emptyStateInline}>
                                    <Ionicons name="receipt-outline" size={42} color="#999" />
                                    <Text style={styles.emptyStateText}>No fee records found</Text>
                                    <Text style={styles.emptyStateSubtext}>
                                        Contact your school administrator to set up fee structures
                                    </Text>
                                </View>
                            ) : (
                                groupedFees.map((group) => (
                                    <View key={group.title} style={styles.feeGroupBlock}>
                                        <View style={styles.modalSectionHeader}>
                                            <Text style={styles.modalSectionTitle}>{group.title}</Text>
                                            <View style={styles.modalSectionBadges}>
                                                {group.unpaid.length > 0 && (
                                                    <View style={[styles.modalSectionBadge, styles.pendingBadge]}>
                                                        <Text
                                                            style={[
                                                                styles.modalSectionBadgeText,
                                                                styles.pendingBadgeText,
                                                            ]}
                                                        >
                                                            {group.unpaid.length} Pending
                                                        </Text>
                                                    </View>
                                                )}
                                                {group.paid.length > 0 && (
                                                    <View style={[styles.modalSectionBadge, styles.paidBadge]}>
                                                        <Text
                                                            style={[
                                                                styles.modalSectionBadgeText,
                                                                styles.paidBadgeText,
                                                            ]}
                                                        >
                                                            {group.paid.length} Paid
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                        </View>

                                        {group.unpaid.map((fee, index) => (
                                            <View key={`unpaid-${fee.id || index}`} style={styles.feeItemWrap}>
                                                <FeeCard fee={fee} compact />
                                            </View>
                                        ))}

                                        {group.paid.map((fee, index) => (
                                            <View key={`paid-${fee.id || index}`} style={styles.feeItemWrap}>
                                                <FeeCard fee={fee} compact />
                                            </View>
                                        ))}
                                    </View>
                                ))
                            )}
                        </View>
                    )}
                </Animated.View>

                {school && (
                    <Animated.View
                        style={[
                            styles.section,
                            {
                                opacity: fadeAnim,
                                transform: [{ translateY: slideUpAnim }],
                            },
                        ]}
                    >
                        <Text style={styles.sectionTitle}>School Information</Text>
                        <TouchableOpacity onPress={navigateToSchoolInfo} activeOpacity={0.85}>
                            <BlurView intensity={60} tint="dark" style={styles.schoolCard}>
                                <Text style={styles.schoolName}>{school.name}</Text>
                                <View style={styles.schoolDetails}>
                                    {school.city && school.state && (
                                        <View style={styles.detailItem}>
                                            <Ionicons name="location-outline" size={16} color="#999" />
                                            <Text style={styles.detailText}>
                                                {school.city}, {school.state}
                                            </Text>
                                        </View>
                                    )}
                                    {school.contact_number && (
                                        <View style={styles.detailItem}>
                                            <Ionicons name="call-outline" size={16} color="#999" />
                                            <Text style={styles.detailText}>{school.contact_number}</Text>
                                        </View>
                                    )}
                                </View>
                                <Text style={styles.viewFullInfo}>Tap to view full information</Text>
                            </BlurView>
                        </TouchableOpacity>
                    </Animated.View>
                )}

                <View style={styles.footerWrap}>
                    <Text style={styles.poweredByText}>Powered by BinaryLenz</Text>
                </View>

                <View style={styles.bottomSpacer} />
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    scrollViewContent: {
        flexGrow: 1,
        paddingBottom: 60,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingContent: {
        alignItems: 'center',
    },
    loadingText: {
        color: 'white',
        fontSize: 18,
        marginTop: 16,
        fontWeight: '600',
    },
    scrollView: {
        flex: 1,
    },
    header: {
        padding: 20,
        paddingTop: 10,
        marginTop: 45,
    },
    blurHeader: {
        borderRadius: 20,
        overflow: 'hidden',
        padding: 20,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    welcomeSection: {
        flex: 1,
    },
    greeting: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 16,
        marginBottom: 4,
    },
    studentName: {
        color: 'white',
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 4,
    },
    studentInfo: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 14,
        marginBottom: 2,
    },
    parentInfo: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 12,
        marginTop: 4,
    },
    logoutButton: {
        padding: 8,
    },
    section: {
        padding: 20,
        paddingTop: 0,
    },
    sectionTitle: {
        color: 'white',
        fontSize: 20,
        fontWeight: '700',
        marginBottom: 16,
    },
    quickActions: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 10,
    },
    quickAction: {
        alignItems: 'center',
        flex: 1,
    },
    actionGradient: {
        width: 60,
        height: 60,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    actionText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '500',
        textAlign: 'center',
    },
    summaryCard: {
        borderRadius: 16,
        overflow: 'hidden',
        padding: 20,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    summaryItem: {
        alignItems: 'center',
        flex: 1,
    },
    summaryLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
        marginBottom: 8,
    },
    summaryValue: {
        color: 'white',
        fontSize: 16,
        fontWeight: '700',
    },
    paidSummary: {
        color: '#4CAF50',
    },
    feeDetailsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    viewAllButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(102, 126, 234, 0.2)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    viewAllText: {
        color: '#667eea',
        fontSize: 14,
        fontWeight: '600',
        marginRight: 4,
    },
    feePreviewCard: {
        borderRadius: 16,
        overflow: 'hidden',
        padding: 16,
    },
    feePreviewRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        marginBottom: 12,
    },
    feePreviewItem: {
        alignItems: 'center',
        flex: 1,
    },
    feePreviewLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
        marginBottom: 4,
    },
    feePreviewValue: {
        color: 'white',
        fontSize: 24,
        fontWeight: '700',
    },
    feePreviewDivider: {
        width: 1,
        height: 30,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
    },
    feePreviewHint: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 11,
        textAlign: 'center',
        marginTop: 8,
    },
    feeDropdown: {
        marginTop: 14,
        padding: 14,
        borderRadius: 18,
        backgroundColor: 'rgba(10, 10, 20, 0.22)',
        overflow: 'visible',
    },
    feeGroupBlock: {
        marginBottom: 18,
        overflow: 'visible',
    },
    feeItemWrap: {
        marginTop: 8,
        overflow: 'visible',
    },
    schoolCard: {
        borderRadius: 16,
        overflow: 'hidden',
        padding: 20,
    },
    schoolName: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 12,
    },
    schoolDetails: {
        gap: 8,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    detailText: {
        color: 'rgba(255, 255, 255, 0.8)',
        fontSize: 14,
    },
    viewFullInfo: {
        color: '#667eea',
        fontSize: 12,
        marginTop: 8,
        fontWeight: '500',
        textAlign: 'center',
    },
    footerWrap: {
        paddingTop: 20,
        paddingBottom: 8,
        alignItems: 'center',
    },
    poweredByText: {
        color: 'rgba(255, 255, 255, 0.65)',
        fontSize: 13,
        fontWeight: '600',
        letterSpacing: 0.4,
    },
    bottomSpacer: {
        height: 40,
    },
    feeCard: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 12,
        padding: 16,
        borderLeftWidth: 4,
        borderLeftColor: '#667eea',
        overflow: 'visible',
    },
    feeCardCompact: {
        padding: 12,
    },
    feeHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
        gap: 10,
    },
    feeTitleContainer: {
        flex: 1,
        minWidth: 0,
        paddingRight: 8,
    },
    feeName: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
        flexShrink: 1,
        flexWrap: 'wrap',
        lineHeight: 22,
    },
    feeTermInfo: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 12,
        fontWeight: '500',
        flexWrap: 'wrap',
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        marginLeft: 8,
        alignSelf: 'flex-start',
    },
    statusText: {
        color: 'white',
        fontSize: 11,
        fontWeight: '600',
    },
    feeAmounts: {
        gap: 8,
    },
    amountRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
    },
    amountLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 14,
        flexShrink: 0,
    },
    amountValue: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'right',
        flexShrink: 1,
        flexWrap: 'wrap',
    },
    paidAmount: {
        color: '#4CAF50',
    },
    modalSectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: 'rgba(102, 126, 234, 0.22)',
        borderRadius: 12,
        marginBottom: 8,
        gap: 10,
    },
    modalSectionTitle: {
        color: 'white',
        fontSize: 16,
        fontWeight: '700',
        flex: 1,
        minWidth: 0,
        flexWrap: 'wrap',
        lineHeight: 22,
        paddingRight: 6,
    },
    modalSectionBadges: {
        flexDirection: 'row',
        gap: 8,
        flexWrap: 'wrap',
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    modalSectionBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    pendingBadge: {
        backgroundColor: 'rgba(255, 107, 107, 0.2)',
    },
    paidBadge: {
        backgroundColor: 'rgba(76, 175, 80, 0.2)',
    },
    modalSectionBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    pendingBadgeText: {
        color: '#FF6B6B',
    },
    paidBadgeText: {
        color: '#4CAF50',
    },
    emptyStateInline: {
        borderRadius: 16,
        padding: 30,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        minHeight: 200,
    },
    emptyStateText: {
        color: '#999',
        fontSize: 16,
        marginTop: 12,
        fontWeight: '500',
    },
    emptyStateSubtext: {
        color: '#666',
        fontSize: 12,
        marginTop: 8,
        textAlign: 'center',
    },
});