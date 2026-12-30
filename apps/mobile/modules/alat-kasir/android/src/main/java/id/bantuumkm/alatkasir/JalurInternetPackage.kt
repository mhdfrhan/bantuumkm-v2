package id.bantuumkm.alatkasir

import android.app.Application
import android.content.Context
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package
import java.io.File
import java.util.concurrent.TimeUnit
import okhttp3.Cache

/**
 * Bawaan React Native tidak punya batas waktu, dan jalur lama yang mati karena wifi putus tetap dipakai terus.
 * Akibatnya aplikasinya baru nyambung lagi sesudah ditutup. Di sini jalurnya diketuk tiap 10 detik, dan yang tidak menjawab dibuang.
 */
class JalurInternetPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> = listOf(
    object : ApplicationLifecycleListener {
      override fun onCreate(application: Application) {
        val simpanan by lazy { Cache(File(application.cacheDir, "http-cache"), 10L * 1024 * 1024) }
        OkHttpClientProvider.setOkHttpClientFactory(OkHttpClientFactory {
          OkHttpClientProvider.createClientBuilder().cache(simpanan).connectTimeout(10, TimeUnit.SECONDS).pingInterval(10, TimeUnit.SECONDS).build()
        })
      }
    },
  )
}
