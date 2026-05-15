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
    SafeAreaView,
    ActivityIndicator
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../src/api';
import { ACCESS_TOKEN } from '../src/constant';

const { width, height } = Dimensions.get('window');

export default function Profile({ navigation }) {
    const [student, setStudent] = useState(null);
    const [loading, setLoading] = useState(true);

    // Animation values
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideUpAnim = useRef(new Animated.Value(30)).current;
    const scaleAnim = useRef(new Animated.Value(0.9)).current;

    useEffect(() => {
        loadStudentProfile();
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

    const loadStudentProfile = async () => {
        try {
            const token = await AsyncStorage.getItem(ACCESS_TOKEN);
            if (!token) {
                navigation.replace('Login');
                return;
            }

            const response = await api.get('main/students/me/');
            const studentData = response.data;

            setStudent(studentData);

        } catch (error) {
            console.error('Error loading profile:', error);
            Alert.alert('Error', 'Failed to load profile data');
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const InfoCard = ({ title, children, style }) => (
        <Animated.View
            style={[
                styles.infoCard,
                style,
                {
                    opacity: fadeAnim,
                    transform: [
                        { translateY: slideUpAnim },
                        { scale: scaleAnim }
                    ],
                },
            ]}
        >
            <Text style={styles.cardTitle}>{title}</Text>
            {children}
        </Animated.View>
    );

    const InfoRow = ({ label, value, icon }) => (
        <View style={styles.infoRow}>
            <View style={styles.infoLabelContainer}>
                <Ionicons name={icon} size={20} color="#667eea" style={styles.rowIcon} />
                <Text style={styles.infoLabel}>{label}</Text>
            </View>
            <View style={styles.infoValueContainer}>
                <Text style={styles.infoValue}>{value || 'N/A'}</Text>
            </View>
        </View>
    );

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <LinearGradient
                    colors={['#667eea', '#764ba2']}
                    style={StyleSheet.absoluteFill}
                />
                <Animated.View style={[styles.loadingContent, { opacity: fadeAnim }]}>
                    <Ionicons name="person-circle-outline" size={64} color="white" />
                    <Text style={styles.loadingText}>Loading Profile...</Text>
                </Animated.View>
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Background Gradient */}
            <LinearGradient
                colors={['#667eea', '#764ba2', '#f093fb']}
                style={StyleSheet.absoluteFill}
            />

            <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
                {/* Header */}
                <Animated.View
                    style={[
                        styles.header,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }],
                        },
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
                                <Text style={styles.headerTitle}>Student Profile</Text>
                            </View>
                            
                            <View style={styles.editButtonPlaceholder} />
                        </View>
                    </BlurView>
                </Animated.View>

                {/* Profile Header Card */}
                <Animated.View
                    style={[
                        styles.profileHeaderCard,
                        {
                            opacity: fadeAnim,
                            transform: [{ translateY: slideUpAnim }],
                        },
                    ]}
                >
                    <BlurView intensity={60} tint="dark" style={styles.profileBlur}>
                        <View style={styles.avatarSection}>
                            <LinearGradient
                                colors={['#667eea', '#764ba2']}
                                style={styles.avatar}
                            >
                                <Text style={styles.avatarText}>
                                    {student?.first_name?.[0]}{student?.last_name?.[0]}
                                </Text>
                            </LinearGradient>
                            <View style={styles.nameSection}>
                                <Text style={styles.displayName}>
                                    {student?.first_name} {student?.last_name}
                                </Text>
                                {student?.other_names && (
                                    <Text style={styles.otherNames}>
                                        {student.other_names}
                                    </Text>
                                )}
                                <Text style={styles.studentId}>
                                    ID: {student?.student_id}
                                </Text>
                            </View>
                        </View>
                    </BlurView>
                </Animated.View>

                {/* Personal Information */}
                <InfoCard title="Personal Information">
                    <InfoRow
                        label="First Name"
                        value={student?.first_name}
                        icon="person-outline"
                    />
                    <InfoRow
                        label="Last Name"
                        value={student?.last_name}
                        icon="person-outline"
                    />
                    <InfoRow
                        label="Other Names"
                        value={student?.other_names}
                        icon="people-outline"
                    />
                    
                    <InfoRow
                        label="Student ID"
                        value={student?.student_id}
                        icon="id-card-outline"
                    />
                </InfoCard>

                {/* Class & School Information */}
                <InfoCard title="Academic Information">
                    <InfoRow
                        label="Class"
                        value={student?.school_class?.name}
                        icon="school-outline"
                    />
                    
                    <InfoRow
                        label="School"
                        value={student?.school_class?.school?.name}
                        icon="business-outline"
                    />
                    
                    <InfoRow
                        label="Date Joined"
                        value={formatDate(student?.date_added)}
                        icon="calendar-outline"
                    />
                </InfoCard>

                {/* Parent/Guardian Information */}
                <InfoCard title="Parent/Guardian Information">
                    <InfoRow
                        label="Parent Name"
                        value={student?.parent_name}
                        icon="people-circle-outline"
                    />
                    
                    <InfoRow
                        label="Parent Contact"
                        value={student?.parent_contact}
                        icon="call-outline"
                    />
                </InfoCard>

                {/* Quick Stats */}
                <InfoCard title="Quick Stats">
                    <View style={styles.statsGrid}>
                        <View style={styles.statItem}>
                            <Ionicons name="document-text-outline" size={24} color="#667eea" />
                            <Text style={styles.statNumber}>
                                {student?.student_fees?.length || 0}
                            </Text>
                            <Text style={styles.statLabel}>Fee Items</Text>
                        </View>
                        
                        <View style={styles.statItem}>
                            <Ionicons name="checkmark-circle-outline" size={24} color="#4CAF50" />
                            <Text style={styles.statNumber}>
                                {student?.student_fees?.filter(fee => fee.balance <= 0).length || 0}
                            </Text>
                            <Text style={styles.statLabel}>Paid Fees</Text>
                        </View>
                        
                        <View style={styles.statItem}>
                            <Ionicons name="time-outline" size={24} color="#FF6B6B" />
                            <Text style={styles.statNumber}>
                                {student?.student_fees?.filter(fee => fee.balance > 0).length || 0}
                            </Text>
                            <Text style={styles.statLabel}>Pending Fees</Text>
                        </View>
                    </View>
                </InfoCard>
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
        marginTop: 45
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
    editButtonPlaceholder: {
        width: 40,
        height: 40,
    },
    profileHeaderCard: {
        padding: 20,
        paddingTop: 0,
    },
    profileBlur: {
        borderRadius: 20,
        overflow: 'hidden',
        padding: 20,
    },
    avatarSection: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    avatarText: {
        color: 'white',
        fontSize: 24,
        fontWeight: 'bold',
    },
    nameSection: {
        flex: 1,
    },
    displayName: {
        color: 'white',
        fontSize: 24,
        fontWeight: '700',
        marginBottom: 4,
    },
    otherNames: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 16,
        marginBottom: 4,
    },
    studentId: {
        color: 'rgba(255, 255, 255, 0.6)',
        fontSize: 14,
    },
    infoCard: {
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderRadius: 16,
        padding: 20,
        margin: 20,
        marginTop: 0,
        borderLeftWidth: 4,
        borderLeftColor: '#667eea',
    },
    cardTitle: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 16,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    },
    infoLabelContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    rowIcon: {
        marginRight: 12,
        width: 24,
    },
    infoLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 14,
        fontWeight: '500',
    },
    infoValueContainer: {
        flex: 1,
        alignItems: 'flex-end',
    },
    infoValue: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
        textAlign: 'right',
    },
    statsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
    },
    statItem: {
        alignItems: 'center',
        flex: 1,
    },
    statNumber: {
        color: 'white',
        fontSize: 20,
        fontWeight: '700',
        marginTop: 8,
        marginBottom: 4,
    },
    statLabel: {
        color: 'rgba(255, 255, 255, 0.7)',
        fontSize: 12,
        textAlign: 'center',
    },
});