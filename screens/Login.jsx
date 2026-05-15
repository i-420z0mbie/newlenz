// screens/Login.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Alert,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  TouchableOpacity,
  Dimensions,
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import api from '../src/api';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ACCESS_TOKEN, REFRESH_TOKEN, SAVED_ACCOUNTS } from '../src/constant';

const { width, height } = Dimensions.get('window');

export default function Login({ navigation, registerPushToken }) {
  const [studentId, setStudentId] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState({ studentId: '', password: '' });
  const [serverError, setServerError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState({ studentId: false, pin: false });
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);

  // Refs for inputs
  const studentIdRef = useRef(null);
  const pinRef = useRef(null);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const gradientAnim = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.8)).current;
  const formTranslateY = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    checkExistingToken();
    loadSavedAccounts();
    
    const keyboardDidShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      handleKeyboardShow
    );
    const keyboardDidHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      handleKeyboardHide
    );

    startAnimations();

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const checkExistingToken = async () => {
    try {
      const token = await AsyncStorage.getItem(ACCESS_TOKEN);
      if (token) {
        try {
          await api.get('main/students/me/');
          navigation.replace('Home');
        } catch (error) {
          await AsyncStorage.removeItem(ACCESS_TOKEN);
          await AsyncStorage.removeItem(REFRESH_TOKEN);
        }
      }
    } catch (err) {
      console.warn('Token check error', err);
    }
  };

  const loadSavedAccounts = async () => {
    try {
      setIsLoadingAccounts(true);
      const accountsData = await AsyncStorage.getItem(SAVED_ACCOUNTS);
      if (accountsData) {
        const accounts = JSON.parse(accountsData);
        setSavedAccounts(accounts);
      }
    } catch (error) {
      console.error('Error loading saved accounts:', error);
    } finally {
      setIsLoadingAccounts(false);
    }
  };

  const saveAccount = async (studentData, token) => {
    try {
      const account = {
        student_id: studentData.student_id,
        first_name: studentData.first_name,
        last_name: studentData.last_name,
        avatar_initials: `${studentData.first_name?.[0] || ''}${studentData.last_name?.[0] || ''}`.toUpperCase(),
        school_name: studentData.school?.name || '',
        class_name: studentData.school_class?.name || '',
        timestamp: new Date().toISOString(),
        token: token
      };

      // Check if account already exists
      const existingAccounts = savedAccounts.filter(
        acc => acc.student_id !== studentData.student_id
      );

      // Add new account to beginning of array (most recent first)
      const updatedAccounts = [account, ...existingAccounts];

      // Keep only last 4 accounts (like Facebook)
      const limitedAccounts = updatedAccounts.slice(0, 4);

      setSavedAccounts(limitedAccounts);
      await AsyncStorage.setItem(SAVED_ACCOUNTS, JSON.stringify(limitedAccounts));
    } catch (error) {
      console.error('Error saving account:', error);
    }
  };

  const removeAccount = async (studentIdToRemove) => {
    try {
      Alert.alert(
        'Remove Account',
        'Are you sure you want to remove this saved account?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Remove',
            style: 'destructive',
            onPress: async () => {
              const updatedAccounts = savedAccounts.filter(
                acc => acc.student_id !== studentIdToRemove
              );
              setSavedAccounts(updatedAccounts);
              await AsyncStorage.setItem(SAVED_ACCOUNTS, JSON.stringify(updatedAccounts));
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error removing account:', error);
    }
  };

  const handleSavedAccountPress = async (account) => {
    try {
      setIsLoading(true);
      
      // Clear current input fields
      setStudentId('');
      setPin('');
      
      // Try to use the saved token first
      if (account.token) {
        await AsyncStorage.setItem(ACCESS_TOKEN, account.token);
        
        try {
          const studentResponse = await api.get('main/students/me/');
          navigation.replace('Home');
          return;
        } catch (error) {
          console.log('Saved token expired');
        }
      }
      
      // Token expired or not available, auto-fill student ID
      setStudentId(account.student_id);
      pinRef.current?.focus();
      
      // Show message that PIN is needed
      setTimeout(() => {
        Alert.alert(
          'Enter PIN',
          'Please enter your PIN to continue',
          [{ text: 'OK' }]
        );
      }, 300);
      
    } catch (error) {
      console.error('Error with saved account:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyboardShow = (event) => {
    setKeyboardVisible(true);
    Animated.timing(formTranslateY, {
      toValue: -30,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const handleKeyboardHide = () => {
    setKeyboardVisible(false);
    Animated.timing(formTranslateY, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const startAnimations = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 10,
        friction: 3,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const animateButton = () => {
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const validateField = (fieldName, value) => {
    let errorMessage = '';
    
    if (!value.trim()) {
      errorMessage = `${fieldName === 'username' ? 'Student ID' : 'PIN'} is required`;
    } else if (fieldName === 'password' && value.length < 4) {
      errorMessage = 'PIN must be at least 4 characters';
    }
    
    setError(prev => ({
      ...prev,
      [fieldName === 'username' ? 'studentId' : 'password']: errorMessage
    }));
    
    return !errorMessage;
  };

  const performLogin = async (sid, pwd) => {
    try {
      const response = await api.post('main/students/login/', {
        student_id: sid,
        pin: pwd
      });
      
      const { token, student } = response.data;
      
      // Store tokens
      await AsyncStorage.setItem(ACCESS_TOKEN, token);
      if (response.data.refresh) {
        await AsyncStorage.setItem(REFRESH_TOKEN, response.data.refresh);
      }
      
      // Save account for future quick login
      await saveAccount(student, token);
      
      // Push registration
      if (props.registerPushToken) {
      console.log('Attempting push token registration...');
      props.registerPushToken()
        .then(() => console.log('✅ Push token registered'))
        .catch(err => console.warn('⚠️ Push registration error:', err));
    }
      
      navigation.replace('Home');
    } catch (error) {
      throw error;
    }
  };

  const handleLogin = async () => {
    animateButton();
    setServerError('');

    const validStudentId = validateField('username', studentId);
    const validPin = validateField('password', pin);
    if (!validStudentId || !validPin) return;

    setIsLoading(true);

    try {
      console.log('🟡 Attempting login...');
      await performLogin(studentId.trim(), pin);
    } catch (err) {
      console.error('❌ Login error:', err.response?.data || err.message);

      if (err?.response?.status === 401) {
        setServerError('Incorrect Student ID or PIN.');
      } else if (err?.response?.status === 400) {
        setServerError('Invalid credentials. Please check and try again.');
      } else if (err?.response?.status === 404) {
        setServerError('Student account not found.');
      } else {
        setServerError(
          err?.response?.data?.detail ||
          err?.response?.data?.message ||
          'Login failed. Please try again later.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  };

  const focusNextField = (nextField) => {
    nextField?.current?.focus();
  };

  const interpolateGradient = gradientAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const rotateStyle = {
    transform: [{ rotate: interpolateGradient }]
  };

  const SavedAccountItem = ({ account, index }) => (
    <TouchableOpacity
      onPress={() => handleSavedAccountPress(account)}
      style={styles.savedAccountItem}
      activeOpacity={0.7}
    >
      <View style={styles.savedAccountContent}>
        <View style={styles.savedAccountAvatar}>
          <LinearGradient
            colors={['#667eea', '#764ba2']}
            style={styles.avatarGradient}
          >
            <Text style={styles.avatarText}>
              {account.avatar_initials}
            </Text>
          </LinearGradient>
        </View>
        
        <View style={styles.savedAccountInfo}>
          <Text style={styles.savedAccountName} numberOfLines={1}>
            {account.first_name} {account.last_name}
          </Text>
          <Text style={styles.savedAccountSubtitle} numberOfLines={1}>
            Student ID: {account.student_id}
          </Text>
          {account.class_name && (
            <Text style={styles.savedAccountClass} numberOfLines={1}>
              {account.class_name}
            </Text>
          )}
        </View>
        
        <TouchableOpacity
          onPress={() => removeAccount(account.student_id)}
          style={styles.removeAccountButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={20} color="#666" />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      {/* Animated Background Gradient - stays behind everything */}
      <Animated.View style={[styles.backgroundGradient, rotateStyle]}>
        <LinearGradient
          colors={['#667eea', '#764ba2', '#f093fb', '#f5576c']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      {/* Main ScrollView - now the only touch handler, scrolling works from anywhere */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContainer}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"   // Dismiss keyboard when user starts dragging
        showsVerticalScrollIndicator={false}
        bounces={true}
        alwaysBounceVertical={true}
      >
        {/* Main Content */}
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [
                { translateY: slideAnim },
                { translateY: formTranslateY }
              ]
            }
          ]}
        >
          <BlurView intensity={80} tint="dark" style={styles.blurContainer}>
            {/* Logo/Header */}
            <Animated.View style={[styles.header, { transform: [{ scale: logoScale }] }]}>
              <LinearGradient
                colors={['#667eea', '#764ba2']}
                style={styles.logoGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Ionicons name="school" size={32} color="white" />
              </LinearGradient>
              <Text style={styles.welcomeText}>Welcome To LenzPay</Text>
              <Text style={styles.subtitle}>
                Sign in to continue
              </Text>
            </Animated.View>

            {/* Form */}
            <View style={styles.form}>
              {/* Student ID Input */}
              <View style={styles.inputContainer}>
                <View style={[
                  styles.inputWrapper,
                  isFocused.studentId && styles.inputFocused,
                  error.studentId && styles.inputError
                ]}>
                  <Ionicons
                    name="person-outline"
                    size={20}
                    color={isFocused.studentId ? '#667eea' : '#666'}
                  />
                  <TextInput
                    ref={studentIdRef}
                    style={styles.input}
                    placeholder="Student ID"
                    placeholderTextColor="#999"
                    autoCapitalize="none"
                    keyboardType="default"
                    returnKeyType="next"
                    value={studentId}
                    onChangeText={setStudentId}
                    onFocus={() => setIsFocused({ ...isFocused, studentId: true })}
                    onBlur={() => setIsFocused({ ...isFocused, studentId: false })}
                    onSubmitEditing={() => focusNextField(pinRef)}
                    blurOnSubmit={false}
                  />
                </View>
                {error.studentId ? (
                  <Text style={styles.errorText}>{error.studentId}</Text>
                ) : null}
              </View>

              {/* PIN Input */}
              <View style={styles.inputContainer}>
                <View style={[
                  styles.inputWrapper,
                  isFocused.pin && styles.inputFocused,
                  error.password && styles.inputError
                ]}>
                  <Ionicons
                    name="key-outline"
                    size={20}
                    color={isFocused.pin ? '#667eea' : '#666'}
                  />
                  <TextInput
                    ref={pinRef}
                    style={styles.input}
                    placeholder="PIN"
                    placeholderTextColor="#999"
                    autoCapitalize="none"
                    keyboardType="number-pad"
                    returnKeyType="done"
                    secureTextEntry={!showPassword}
                    value={pin}
                    onChangeText={setPin}
                    onFocus={() => setIsFocused({ ...isFocused, pin: true })}
                    onBlur={() => setIsFocused({ ...isFocused, pin: false })}
                    onSubmitEditing={handleLogin}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeIcon}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={20}
                      color="#666"
                    />
                  </TouchableOpacity>
                </View>
                {error.password ? (
                  <Text style={styles.errorText}>{error.password}</Text>
                ) : null}
              </View>

              {/* Server Error */}
              {serverError ? (
                <View style={styles.serverError}>
                  <Ionicons name="warning-outline" size={16} color="#ff4757" />
                  <Text style={styles.serverErrorText}>{serverError}</Text>
                </View>
              ) : null}

              {/* Login Button */}
              <TouchableOpacity
                style={styles.buttonContainer}
                onPress={handleLogin}
                disabled={isLoading}
                activeOpacity={0.9}
              >
                <Animated.View style={[styles.buttonGradient, { transform: [{ scale: buttonScale }] }]}>
                  <LinearGradient
                    colors={['#667eea', '#764ba2']}
                    style={StyleSheet.absoluteFill}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                  />
                  {isLoading ? (
                    <ActivityIndicator size="small" color="white" />
                  ) : (
                    <View style={styles.buttonContent}>
                      <Text style={styles.buttonText}>Log In</Text>
                    </View>
                    
                  )}
                </Animated.View>
              </TouchableOpacity>

              {/* Divider */}
              <View style={styles.dividerContainer}>
                <View style={styles.divider} />
                <Text style={styles.dividerText}>OR</Text>
                <View style={styles.divider} />
              </View>
            </View>
          </BlurView>

          {/* Saved Accounts Section - Below the login form */}
          {!keyboardVisible && savedAccounts.length > 0 && (
            <View style={styles.savedAccountsContainer}>
              <Text style={styles.savedAccountsTitle}>
                Saved Accounts
              </Text>
              <Text style={styles.savedAccountsSubtitle}>
                Choose from recently used accounts
              </Text>
              
              <View style={styles.savedAccountsList}>
                {savedAccounts.map((account, index) => (
                  <SavedAccountItem key={account.student_id} account={account} index={index} />
                ))}
              </View>
              
              <TouchableOpacity
                onPress={() => {
                  setStudentId('');
                  setPin('');
                  studentIdRef.current?.focus();
                }}
                style={styles.useAnotherAccountButton}
              >
                <Text style={styles.useAnotherAccountText}>
                  Use another account
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </Animated.View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            By logging in, you agree to our Terms and Privacy Policy.
          </Text>
          <Text style={styles.footerText}>
            Need help? Contact your school administrator.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  scrollView: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    paddingBottom: 40,
  },
  backgroundGradient: {
    position: 'absolute',
    width: width * 2,
    height: height * 2,
    top: -height / 2,
    left: -width / 2,
  },
  content: {
    paddingHorizontal: 20,
    marginTop: 175,
    minHeight: height * 0.8,
  },
  blurContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    padding: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  logoGradient: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  welcomeText: {
    fontSize: 28,
    fontWeight: '700',
    color: 'white',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
  },
  form: {
    width: '100%',
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  inputFocused: {
    borderColor: '#667eea',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
  },
  inputError: {
    borderColor: '#ff4757',
  },
  input: {
    flex: 1,
    marginLeft: 12,
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
  },
  eyeIcon: {
    padding: 4,
  },
  errorText: {
    color: '#ff4757',
    fontSize: 12,
    marginTop: 6,
    marginLeft: 4,
    fontWeight: '500',
  },
  serverError: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 71, 87, 0.1)',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#ff4757',
  },
  serverErrorText: {
    color: '#ff4757',
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
  },
  buttonContainer: {
    borderRadius: 8,
    overflow: 'hidden',
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    marginBottom: 16,
  },
  buttonGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  buttonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  divider: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  dividerText: {
    color: 'rgba(255, 255, 255, 0.5)',
    paddingHorizontal: 12,
    fontSize: 14,
    fontWeight: '500',
  },
  // Saved Accounts Section (Facebook-style)
  savedAccountsContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: 20,
  },
  savedAccountsTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  savedAccountsSubtitle: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: 14,
    marginBottom: 20,
  },
  savedAccountsList: {
    marginBottom: 16,
  },
  savedAccountItem: {
    marginBottom: 12,
  },
  savedAccountContent: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  savedAccountAvatar: {
    marginRight: 12,
  },
  avatarGradient: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
  },
  savedAccountInfo: {
    flex: 1,
  },
  savedAccountName: {
    color: 'white',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  savedAccountSubtitle: {
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 14,
    marginBottom: 2,
  },
  savedAccountClass: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
  },
  removeAccountButton: {
    padding: 4,
  },
  useAnotherAccountButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  useAnotherAccountText: {
    color: '#667eea',
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 16,
  },
});