import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { type ComponentRef, type ComponentType, useRef, useState } from 'react'
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { finishOnboarding } from '@/features/sawa/data-access/onboarding-store'
import { SawaButton } from '@/features/sawa/ui/button'
import { IllustrationBothSign, IllustrationMeet, IllustrationSamePrice } from '@/features/sawa/ui/illustrations'
import { useTheme } from '@/features/shell/data-access/use-theme'

const PAGES: { Art: ComponentType<{ dark: boolean; size?: number }>; body: string; title: string }[] = [
  {
    Art: IllustrationMeet,
    body: 'Swap tokens with the person next to you at the fair mid price, instead of selling into a thin pool and losing the difference to slippage.',
    title: 'Trade with someone in the room',
  },
  {
    Art: IllustrationSamePrice,
    body: "Each phone fetches the CoinGecko rate on its own, so neither of you has to trust the other's screen. Sawa flags it if the two rates drift apart.",
    title: 'Both phones check the price',
  },
  {
    Art: IllustrationBothSign,
    body: 'One Solana transaction carries both sides. You sign it, they sign it, and both transfers happen together or not at all.',
    title: 'Nothing moves until you both sign',
  },
]

/** First-launch intro: three ideas, then connect a wallet or look around first. */
export function SawaFeatureOnboarding() {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { isDark } = useTheme()
  const { account, connect } = useMobileWallet()
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  const [page, setPage] = useState(0)
  const last = page === PAGES.length - 1

  const goTo = (index: number) => {
    scroller.current?.scrollTo({ animated: true, x: index * width })
    setPage(index)
  }
  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(e.nativeEvent.contentOffset.x / width))

  const connectAndStart = async () => {
    try {
      await connect()
    } catch {
      // Closing the wallet is fine: the home screen offers to connect again.
    }
    finishOnboarding()
  }

  return (
    <View
      className="flex-1 bg-paper dark:bg-paper-dark"
      style={{ paddingBottom: insets.bottom + 16, paddingTop: insets.top }}
    >
      <View className="h-12 flex-row items-center justify-between px-5">
        <View accessibilityLabel="Sawa" className="flex-row items-center gap-2">
          <View className="h-7 w-7 items-center justify-center rounded-full bg-jade">
            <Text className="font-display text-lg leading-6 text-white">=</Text>
          </View>
          <Text className="font-display text-xl text-ink dark:text-ink-dark">sawa</Text>
        </View>
        {last ? null : (
          <Pressable accessibilityRole="button" hitSlop={12} onPress={finishOnboarding}>
            <Text className="font-body-medium text-[16px] text-muted dark:text-muted-dark">Skip</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        horizontal
        onMomentumScrollEnd={onScrollEnd}
        pagingEnabled
        ref={scroller}
        showsHorizontalScrollIndicator={false}
        style={{ flex: 1 }}
      >
        {PAGES.map(({ Art, body, title }, i) => (
          <View
            accessibilityElementsHidden={i !== page}
            className="flex-1 justify-center gap-8 px-7"
            importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}
            key={title}
            style={{ width }}
          >
            <View className="items-center">
              <Art dark={isDark} size={Math.min(width - 48, 340)} />
            </View>
            <View className="gap-3">
              <Text
                accessibilityRole="header"
                className="font-display text-[34px] leading-[38px] text-ink dark:text-ink-dark"
              >
                {title}
              </Text>
              <Text className="font-body text-[17px] leading-6 text-muted dark:text-muted-dark">{body}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <View className="gap-4 px-7">
        <View className="flex-row items-center gap-2">
          {PAGES.map((p, i) => (
            <Pressable
              accessibilityLabel={`Step ${i + 1} of ${PAGES.length}`}
              accessibilityState={{ selected: i === page }}
              accessibilityRole="button"
              hitSlop={10}
              key={p.title}
              onPress={() => goTo(i)}
            >
              <View
                className={`h-2 rounded-full ${i === page ? 'w-7 bg-jade' : 'w-2 bg-ink/15 dark:bg-ink-dark/20'}`}
              />
            </Pressable>
          ))}
        </View>
        {last ? (
          account ? (
            <SawaButton onPress={finishOnboarding}>Start swapping</SawaButton>
          ) : (
            <>
              <SawaButton icon="wallet-outline" onPress={() => void connectAndStart()}>
                Connect wallet
              </SawaButton>
              <SawaButton onPress={finishOnboarding} variant="quiet">
                Look around first
              </SawaButton>
            </>
          )
        ) : (
          <>
            <SawaButton onPress={() => goTo(page + 1)}>Next</SawaButton>
            {/* Holds the space of the last page's second button, so the pages don't jump */}
            <View className="h-11" />
          </>
        )}
      </View>
    </View>
  )
}
