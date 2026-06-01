import axios from 'axios'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

const THIRD_PARTY_USER_INFO_URL = '/yht-api/api/yht/current/info'
const THIRD_PARTY_APP_ID = 'NEUTECHIDC42365713'
const THIRD_PARTY_APP_SECRET = 'sk_Qg59eRra0zggPAUg6PHVcwwcfU9nYsKu'
const BACKEND_LOGIN_USERNAME = 'admin'
const BACKEND_LOGIN_PASSWORD = 'admin123'

export interface ExternalUserProfile {
  userCode: string
  userName: string
  orgIdName: string
  psnclName: string
  deptIdName: string
  staffJobOrgPath: string
  email: string
}

interface ThirdPartyUserResponse {
  code: number
  message: string
  data: ExternalUserProfile
}

interface BackendLoginResponse {
  access_token: string
  token_type: string
}

interface BackendUser {
  id: number
  username: string
  email: string
  role: 'admin' | 'operator' | 'user'
  subsidiary?: string
}

export interface SessionUser {
  id: number
  username: string
  email: string
  role: 'admin' | 'operator' | 'user'
  subsidiary?: string
  displayName: string
  userCode: string
  userName: string
  orgIdName: string
  psnclName: string
  deptIdName: string
  staffJobOrgPath: string
}

interface AuthState {
  user: SessionUser | null
  token: string | null
  isAuthenticated: boolean
  isInitializing: boolean
  initializeSession: () => Promise<void>
  logout: () => void
  clearSession: () => void
}

function getLocalDebugProfile(): ExternalUserProfile {
  return {
    userCode: '100159',
    userName: '王国良',
    orgIdName: '本地调试组织',
    psnclName: '本地调试',
    deptIdName: '研发部',
    staffJobOrgPath: 'PowerVerse/本地调试',
    email: 'wangguoliang@neuedu.com',
  }
}

function toProfileFromSessionUser(user: SessionUser): ExternalUserProfile {
  return {
    userCode: user.userCode,
    userName: user.userName,
    orgIdName: user.orgIdName,
    psnclName: user.psnclName,
    deptIdName: user.deptIdName,
    staffJobOrgPath: user.staffJobOrgPath,
    email: user.email,
  }
}

const ADMIN_USER_CODES = ['100155', '100159']

function determineRole(userCode: string): 'admin' | 'user' {
  return ADMIN_USER_CODES.includes(userCode) ? 'admin' : 'user'
}

function buildSessionUser(backendUser: BackendUser, profile: ExternalUserProfile): SessionUser {
  const userCode = profile.userCode || backendUser.username
  return {
    id: backendUser.id,
    username: backendUser.username,
    email: profile.email || backendUser.email,
    role: determineRole(userCode),
    subsidiary: profile.orgIdName || backendUser.subsidiary,
    displayName: profile.userName || backendUser.username,
    userCode,
    userName: profile.userName || backendUser.username,
    orgIdName: profile.orgIdName || '',
    psnclName: profile.psnclName || '',
    deptIdName: profile.deptIdName || '',
    staffJobOrgPath: profile.staffJobOrgPath || '',
  }
}

async function fetchExternalUserProfile(code: string): Promise<ExternalUserProfile> {
  console.log('[Auth] ====== 步骤1: 请求友空间用户信息 ======')
  console.log('[Auth] 请求URL:', THIRD_PARTY_USER_INFO_URL)
  console.log('[Auth] 请求参数 code:', code)
  console.log('[Auth] 请求头 appId:', THIRD_PARTY_APP_ID)
  console.log('[Auth] 请求头 appSecret:', THIRD_PARTY_APP_SECRET)

  try {
    const res = await axios<ThirdPartyUserResponse>({
      url: THIRD_PARTY_USER_INFO_URL,
      method: 'GET',
      params: { code },
      headers: {
        appId: THIRD_PARTY_APP_ID,
        appSecret: THIRD_PARTY_APP_SECRET,
      },
    })

    console.log('[Auth] 友空间响应状态:', res.status)
    console.log('[Auth] 友空间响应数据:', JSON.stringify(res.data, null, 2))

    if (res.data.code !== 200) {
      const errMsg = res.data.message || '获取第三方用户信息失败'
      console.error('[Auth] 友空间返回错误:', errMsg)
      throw new Error(errMsg)
    }

    console.log('[Auth] 友空间用户信息获取成功:', res.data.data)
    return res.data.data
  } catch (err: unknown) {
    if (err instanceof Error && err.message.includes('获取第三方用户信息失败')) {
      throw err
    }
    console.error('[Auth] 请求友空间接口异常:', err)
    throw err
  }
}

async function loginBackend(): Promise<string> {
  console.log('[Auth] ====== 步骤2: 登录本系统后端 ======')
  console.log('[Auth] 登录用户名:', BACKEND_LOGIN_USERNAME)

  try {
    const res = await axios.post<BackendLoginResponse>('/api/v1/auth/login', {
      username: BACKEND_LOGIN_USERNAME,
      password: BACKEND_LOGIN_PASSWORD,
    })

    console.log('[Auth] 后端登录成功, token:', res.data.access_token ? res.data.access_token.substring(0, 20) + '...' : 'null')
    return res.data.access_token
  } catch (err: unknown) {
    console.error('[Auth] 后端登录失败:', err)
    throw err
  }
}

async function fetchBackendUser(token: string): Promise<BackendUser> {
  console.log('[Auth] ====== 步骤3: 获取后端用户信息 ======')

  try {
    const res = await axios.get<BackendUser>('/api/v1/auth/me', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    console.log('[Auth] 后端用户信息:', JSON.stringify(res.data, null, 2))
    return res.data
  } catch (err: unknown) {
    console.error('[Auth] 获取后端用户信息失败:', err)
    throw err
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isInitializing: true,
      initializeSession: async () => {
        set({ isInitializing: true })

        const code = new URLSearchParams(window.location.search).get('code')?.trim()
        const currentState = get()

        console.log('[Auth] ====== 初始化会话开始 ======')
        console.log('[Auth] 当前URL:', window.location.href)
        console.log('[Auth] URL参数 code:', code)
        console.log('[Auth] 已有session:', !!currentState.token, currentState.user ? `用户: ${currentState.user.userName}` : '无用户')

        try {
          let profile: ExternalUserProfile
          let shouldRedirect = false

          if (code) {
            console.log('[Auth] 检测到code参数，走友空间流程')
            profile = await fetchExternalUserProfile(code)
            console.log('[Auth] 友空间用户信息:', profile)
            shouldRedirect = true
          } else if (currentState.user) {
            console.log('[Auth] 无code参数，使用已有session中的用户信息')
            profile = toProfileFromSessionUser(currentState.user)
          } else {
            console.log('[Auth] 无code参数且无session，使用本地调试模式')
            profile = getLocalDebugProfile()
          }

          const token = currentState.token || await loginBackend()
          const backendUser = await fetchBackendUser(token)

          const sessionUser = buildSessionUser(backendUser, profile)
          console.log('[Auth] ====== 步骤4: 构建会话用户 ======')
          console.log('[Auth] 最终用户信息:', JSON.stringify(sessionUser, null, 2))
          console.log('[Auth] 角色判断 - userCode:', sessionUser.userCode, '→ role:', sessionUser.role)

          set({
            user: sessionUser,
            token,
            isAuthenticated: true,
            isInitializing: false,
          })

          if (shouldRedirect) {
            console.log('[Auth] 清除URL参数，跳转首页')
            window.history.replaceState({}, '', window.location.pathname)
          }

          console.log('[Auth] ====== 会话初始化完成 ======')
        } catch (err) {
          console.error('[Auth] ====== 会话初始化失败 ======')
          console.error('[Auth] 错误详情:', err)

          if (currentState.user && currentState.token) {
            console.log('[Auth] 回退到已有session')
            set({
              user: currentState.user,
              token: currentState.token,
              isAuthenticated: true,
              isInitializing: false,
            })
            return
          }

          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isInitializing: false,
          })
        }
      },
      logout: () => {
        set({ user: null, token: null, isAuthenticated: false, isInitializing: false })
      },
      clearSession: () => {
        set({ user: null, token: null, isAuthenticated: false, isInitializing: false })
      },
    }),
    {
      name: 'powerverse-session',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
)
