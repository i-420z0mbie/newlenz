// screens/Receipts.js
import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    ScrollView,
    StyleSheet,
    TouchableOpacity,
    Animated,
    Dimensions,
    Alert,
    Platform,
    ActivityIndicator,
    RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
// import * as FileSystem from 'expo-file-system/legacy';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import api from '../src/api';
import { ACCESS_TOKEN } from '../src/constant';

const { width, height } = Dimensions.get('window');


const SERVER_URL = 'https://binarylenz.mycasaz.com';
const NORMALIZED_SERVER_URL = SERVER_URL.replace(/\/$/, '');

export default function Receipts({ navigation }) {
    const [receipts, setReceipts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [downloading, setDownloading] = useState(null);

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideUpAnim = useRef(new Animated.Value(30)).current;

    useEffect(() => {
        loadReceipts();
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
            })
        ]).start();
    };

    const loadReceipts = async () => {
        try {
            const token = await AsyncStorage.getItem(ACCESS_TOKEN);
            if (!token) {
                navigation.replace('Login');
                return;
            }

            const response = await api.get('main/receipt/');
            setReceipts(response.data);

        } catch (error) {
            console.error('Error loading receipts:', error);
            Alert.alert('Error', 'Failed to load receipts');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        loadReceipts();
    };

    /**
     * Robust function to fix media / file URLs returned by a dev server
     */
    const fixMediaUrl = (url) => {
        if (!url) return null;
        if (url.startsWith('/')) {
            return `${NORMALIZED_SERVER_URL}${url}`;
        }
        const devHostRegex = /^https?:\/\/(?:(?:127\.0\.0\.1)|(?:localhost)|(?:192\.168\.\d{1,3}\.\d{1,3}))(?:\:\d+)?/i;
        if (devHostRegex.test(url)) {
            return url.replace(devHostRegex, NORMALIZED_SERVER_URL);
        }
        const port8000Regex = /^http:\/\/[^/]+:8000/i;
        if (port8000Regex.test(url)) {
            return url.replace(port8000Regex, NORMALIZED_SERVER_URL);
        }
        return url;
    };

    const handleDownload = async (receipt) => {
        if (!receipt.pdf_url) {
            Alert.alert('Error', 'PDF not available for this receipt');
            return;
        }

        setDownloading(receipt.id);
        try {
            const token = await AsyncStorage.getItem(ACCESS_TOKEN);
            const downloadUrl = fixMediaUrl(receipt.pdf_url);
            const fileUri = `${FileSystem.documentDirectory}receipt_${receipt.payment_reference}.pdf`;

            const downloadResumable = FileSystem.createDownloadResumable(
                downloadUrl,
                fileUri,
                { headers: token ? { Authorization: `Bearer ${token}` } : {} }
            );

            const { uri } = await downloadResumable.downloadAsync();

            if (await Sharing.isAvailableAsync()) {
                await Sharing.shareAsync(uri, {
                    mimeType: 'application/pdf',
                    dialogTitle: `Receipt - ${receipt.payment_reference}`,
                });
            } else {
                Alert.alert('Success', `Receipt downloaded to: ${uri}`);
            }

        } catch (error) {
            console.error('Download error:', error);
            Alert.alert('Error', 'Failed to download receipt');
        } finally {
            setDownloading(null);
        }
    };

    const handleViewReceipt = async (receipt) => {
        if (!receipt.pdf_url) {
            Alert.alert('Error', 'PDF not available for this receipt');
            return;
        }

        try {
            const viewUrl = fixMediaUrl(receipt.pdf_url);
            await WebBrowser.openBrowserAsync(viewUrl);
        } catch (error) {
            console.error('Error opening PDF:', error);
            Alert.alert('Error', 'Failed to open PDF');
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatAmount = (amount) => {
        if (!amount) return 'N/A';
        return `₵${parseFloat(amount).toFixed(2)}`;
    };

    // Helper to get the fee item name from the nested payment object
    const getFeeItemName = (receipt) => {
        if (receipt.payment?.fee_item_name) {
            return receipt.payment.fee_item_name;
        }
        // fallback to any data field that might contain it
        if (receipt.data?.fee_item_name) {
            return receipt.data.fee_item_name;
        }
        return null;
    };

    const getAcademicInfo = (receipt) => {
        // Try to get academic year & term from payment.student_fee or data
        const studentFee = receipt.payment?.student_fee;
        if (studentFee && (studentFee.academic_year || studentFee.term)) {
            return `${studentFee.academic_year || ''} ${studentFee.term || ''}`.trim();
        }
        if (receipt.data?.academic_year || receipt.data?.term) {
            return `${receipt.data?.academic_year || ''} ${receipt.data?.term || ''}`.trim();
        }
        return null;
    };

    const ReceiptCard = ({ receipt, index }) => {
        const feeItemName = getFeeItemName(receipt);
        const academicInfo = getAcademicInfo(receipt);
        const paymentRef = receipt.payment_reference || receipt.payment?.payment_reference;

        return (
            <Animated.View
                style={[
                    styles.receiptCard,
                    {
                        opacity: fadeAnim,
                        transform: [
                            {
                                translateY: slideUpAnim.interpolate({
                                    inputRange: [0, 30],
                                    outputRange: [0, index * 10]
                                })
                            }
                        ],
                    },
                ]}
            >
                <BlurView intensity={60} tint="dark" style={styles.receiptBlur}>
                    {/* Header with Fee Item Name */}
                    <View style={styles.receiptHeader}>
                        <View style={styles.receiptTitleSection}>
                            <Text style={styles.feeItemName} numberOfLines={1}>
                                {feeItemName || 'Payment'}
                            </Text>
                            <Text style={styles.paymentReference}>
                                Ref: {paymentRef}
                            </Text>
                            {academicInfo ? (
                                <Text style={styles.academicInfo}>
                                    {academicInfo}
                                </Text>
                            ) : null}
                        </View>
                        <View style={[
                            styles.receiptTypeBadge,
                            receipt.receipt_type === 'school' ? styles.schoolBadge : styles.studentBadge
                        ]}>
                            <Text style={styles.receiptTypeText}>
                                {receipt.receipt_type === 'school' ? 'School Copy' : 'Student Copy'}
                            </Text>
                        </View>
                    </View>

                    {/* Payment Details */}
                    <View style={styles.receiptDetails}>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Date:</Text>
                            <Text style={styles.detailValue}>{formatDate(receipt.created_at)}</Text>
                        </View>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Amount:</Text>
                            <Text style={styles.detailValue}>
                                {formatAmount(receipt.payment?.amount || receipt.data?.amount)}
                            </Text>
                        </View>
                        <View style={styles.detailRow}>
                            <Text style={styles.detailLabel}>Status:</Text>
                            <View style={[
                                styles.statusBadge,
                                (receipt.payment?.status === 'successful' || receipt.data?.status === 'successful') 
                                    ? styles.completedBadge 
                                    : styles.pendingBadge
                            ]}>
                                <Text style={styles.statusText}>
                                    {((receipt.payment?.status || receipt.data?.status || 'completed').toUpperCase())}
                                </Text>
                            </View>
                        </View>

                        {receipt.payee_name && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Payee:</Text>
                                <Text style={styles.detailValue}>{receipt.payee_name}</Text>
                            </View>
                        )}

                        {receipt.data?.payment_method && (
                            <View style={styles.detailRow}>
                                <Text style={styles.detailLabel}>Method:</Text>
                                <Text style={styles.detailValue}>
                                    {receipt.data.payment_method.replace(/_/g, ' ').toUpperCase()}
                                </Text>
                            </View>
                        )}
                    </View>

                    {/* Action Buttons */}
                    <View style={styles.actionButtons}>
                        <TouchableOpacity 
                            style={[styles.actionButton, styles.viewButton]}
                            onPress={() => handleViewReceipt(receipt)}
                            disabled={!receipt.pdf_url}
                        >
                            <Ionicons name="eye-outline" size={20} color="white" />
                            <Text style={styles.actionButtonText}>View</Text>
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={[styles.actionButton, styles.downloadButton]}
                            onPress={() => handleDownload(receipt)}
                            disabled={!receipt.pdf_url || downloading === receipt.id}
                        >
                            {downloading === receipt.id ? (
                                <ActivityIndicator size="small" color="white" />
                            ) : (
                                <>
                                    <Ionicons name="download-outline" size={20} color="white" />
                                    <Text style={styles.actionButtonText}>Download</Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* PDF Status */}
                    {!receipt.pdf_url && (
                        <View style={styles.pdfStatus}>
                            <Ionicons name="warning-outline" size={16} color="#FFA726" />
                            <Text style={styles.pdfStatusText}>PDF generating...</Text>
                        </View>
                    )}
                </BlurView>
            </Animated.View>
        );
    };

    const EmptyState = () => (
        <Animated.View 
            style={[
                styles.emptyState,
                { opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }
            ]}
        >
            <BlurView intensity={60} tint="dark" style={styles.emptyBlur}>
                <Ionicons name="receipt-outline" size={64} color="rgba(255,255,255,0.5)" />
                <Text style={styles.emptyTitle}>No Receipts Found</Text>
                <Text style={styles.emptySubtitle}>
                    Your payment receipts will appear here once processed
                </Text>
                <TouchableOpacity 
                    style={styles.refreshButton}
                    onPress={loadReceipts}
                >
                    <Ionicons name="refresh" size={20} color="white" />
                    <Text style={styles.refreshButtonText}>Refresh</Text>
                </TouchableOpacity>
            </BlurView>
        </Animated.View>
    );

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <LinearGradient
                    colors={['#667eea', '#764ba2']}
                    style={StyleSheet.absoluteFill}
                />
                <Animated.View style={[styles.loadingContent, { opacity: fadeAnim }]}>
                    <Ionicons name="receipt-outline" size={64} color="white" />
                    <Text style={styles.loadingText}>Loading Receipts...</Text>
                </Animated.View>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <LinearGradient
                colors={['#667eea', '#764ba2', '#f093fb']}
                style={StyleSheet.absoluteFill}
            />

            <ScrollView 
                style={styles.scrollView} 
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor="white"
                        colors={['white']}
                    />
                }
            >
                {/* Header */}
                <Animated.View
                    style={[
                        styles.header,
                        { opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }
                    ]}
                >
                    <BlurView intensity={80} tint="dark" style={styles.blurHeader}>
                        <View style={styles.headerContent}>
                            <TouchableOpacity 
                                onPress={() => navigation.goBack()}
                                style={styles.backButton}
                            >
                                <Ionicons name="arrow-back" size={24} color="white" />
                            </TouchableOpacity>

                            <View style={styles.headerCenter}>
                                <Text style={styles.headerTitle}>Payment Receipts</Text>
                                <Text style={styles.headerSubtitle}>
                                    {receipts.length} receipt{receipts.length !== 1 ? 's' : ''} found
                                </Text>
                            </View>

                            <TouchableOpacity 
                                onPress={loadReceipts}
                                style={styles.refreshHeaderButton}
                            >
                                <Ionicons name="refresh" size={24} color="white" />
                            </TouchableOpacity>
                        </View>
                    </BlurView>
                </Animated.View>

                {/* Receipts List */}
                <View style={styles.receiptsList}>
                    {receipts.length === 0 ? (
                        <EmptyState />
                    ) : (
                        receipts.map((receipt, index) => (
                            <ReceiptCard 
                                key={receipt.id} 
                                receipt={receipt} 
                                index={index}
                            />
                        ))
                    )}
                </View>

                {/* Help Text */}
                {receipts.length > 0 && (
                    <Animated.View 
                        style={[
                            styles.helpSection,
                            { opacity: fadeAnim, transform: [{ translateY: slideUpAnim }] }
                        ]}
                    >
                        <BlurView intensity={60} tint="dark" style={styles.helpBlur}>
                            <Ionicons name="information-circle-outline" size={20} color="#667eea" />
                            <Text style={styles.helpText}>
                                Your receipts contain only the essential payment information. 
                                Sensitive payment gateway details are hidden for security.
                            </Text>
                        </BlurView>
                    </Animated.View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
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
    },
    blurHeader: {
        borderRadius: 20,
        overflow: 'hidden',
        padding: 16,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    backButton: {
        padding: 8,
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
    headerSubtitle: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
        marginTop: 2,
    },
    refreshHeaderButton: {
        padding: 8,
    },
    receiptsList: {
        padding: 20,
        paddingTop: 10,
    },
    receiptCard: {
        marginBottom: 16,
        borderRadius: 16,
        overflow: 'hidden',
    },
    receiptBlur: {
        padding: 20,
        borderRadius: 16,
    },
    receiptHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    receiptTitleSection: {
        flex: 1,
        marginRight: 12,
    },
    feeItemName: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 4,
    },
    paymentReference: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 12,
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
        marginBottom: 4,
    },
    academicInfo: {
        color: 'rgba(255, 255, 255, 0.5)',
        fontSize: 12,
        fontStyle: 'italic',
    },
    receiptTypeBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
        alignSelf: 'flex-start',
    },
    studentBadge: {
        backgroundColor: 'rgba(76, 175, 80, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(76, 175, 80, 0.5)',
    },
    schoolBadge: {
        backgroundColor: 'rgba(33, 150, 243, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(33, 150, 243, 0.5)',
    },
    receiptTypeText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '600',
    },
    receiptDetails: {
        marginBottom: 16,
    },
    detailRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    detailLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 14,
        fontWeight: '500',
    },
    detailValue: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
    },
    completedBadge: {
        backgroundColor: 'rgba(76, 175, 80, 0.2)',
    },
    pendingBadge: {
        backgroundColor: 'rgba(255, 193, 7, 0.2)',
    },
    statusText: {
        color: 'white',
        fontSize: 12,
        fontWeight: '600',
    },
    actionButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    actionButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        gap: 8,
    },
    viewButton: {
        backgroundColor: 'rgba(102, 126, 234, 0.3)',
        borderWidth: 1,
        borderColor: 'rgba(102, 126, 234, 0.5)',
    },
    downloadButton: {
        backgroundColor: 'rgba(76, 175, 80, 0.3)',
        borderWidth: 1,
        borderColor: 'rgba(76, 175, 80, 0.5)',
    },
    actionButtonText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
    pdfStatus: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 12,
        gap: 8,
    },
    pdfStatusText: {
        color: '#FFA726',
        fontSize: 12,
        fontWeight: '500',
    },
    emptyState: {
        padding: 20,
    },
    emptyBlur: {
        borderRadius: 20,
        padding: 40,
        alignItems: 'center',
        overflow: 'hidden',
    },
    emptyTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        marginTop: 16,
        marginBottom: 8,
    },
    emptySubtitle: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
    refreshButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 20,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 12,
        backgroundColor: 'rgba(102, 126, 234, 0.3)',
        borderWidth: 1,
        borderColor: 'rgba(102, 126, 234, 0.5)',
        gap: 8,
    },
    refreshButtonText: {
        color: 'white',
        fontSize: 14,
        fontWeight: '600',
    },
    helpSection: {
        padding: 20,
        paddingTop: 0,
    },
    helpBlur: {
        borderRadius: 12,
        padding: 16,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        overflow: 'hidden',
    },
    helpText: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
        flex: 1,
        lineHeight: 16,
    },
});